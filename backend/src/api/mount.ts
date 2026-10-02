// TYPE: Functional
// ROLE: The only way to create endpoints: contract + anonymous function.
// RESPONSIBILITY: Translating a posta-shared Contract into a Hono sub-app
// (validation, access, limit, cache, auto-catch) with zero boilerplate.
// MAIN OPERATION: defineEndpoint(contract, fn) answers a ready Hono app.

import { Hono, type Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { handler } from '../utils/handlers.ts';
import { exigirOrigen, requerirRol, requerirSesion, usuarioDe, type AuthUser } from '../modules/auth/guard.ts';
import { limitar } from '../modules/auth/services/limites.ts';
import { ErrorCampo, type Contract } from 'posta-shared';
import { fromDbError } from './errors/pgerrors.ts';

/**
 * What the anonymous function receives: validated inputs plus the caller.
 * `user` is null on public contracts; never null on session/private ones
 * (the access guards reject anonymous callers before the function runs).
 */
export type Ctx<P = never, Q = never, B = never> = {
	/** Validated route params (`/users/:id` → `{ id }`). Empty object when the contract declares none. */
	params: P;
	/** Validated query string (`?limit=20` → `{ limit }`). Empty object when the contract declares none. */
	query: Q;
	/** Validated JSON body. Empty object when the contract declares none. */
	body: B;
	/** The caller resolved from the session cookie. Null only on public contracts. */
	user: AuthUser | null;
};

/**
 * What the anonymous function may answer.
 * - Plain data: answered as JSON with the contract's 2xx code. This is the
 *   common case; most endpoints just `return` what they selected.
 * - Explicit shape: `{ status, body?, headers? }` for anything that is not a
 *   plain 200+JSON (201 with Location, 204 with no body, redirects).
 */
export type Out<T = unknown> = T | { status: number; body?: T; headers?: Record<string, string> };

/**
 * Middleware chain for writes with a session.
 * Writes (POST/PATCH/PUT/DELETE) carrying a cookie need an explicit Origin
 * (CSRF protection); reads (GET/HEAD) and public routes never do.
 * This mirrors the rule routes.ts always followed, now in one place.
 */
const writeGuards = (access: Contract['access'], method: Contract['method']) =>
	access !== 'public' && method !== 'GET' && method !== 'HEAD' ? [exigirOrigen] : [];

/**
 * Middleware chain for the contract access level.
 * - `public`: nobody is asked anything; the function runs anonymous.
 * - `session`: the caller needs an open session (cookie `posta_sid`); without
 *   it Hono answers 401 before the function ever runs.
 * - `private`: session plus the admin role; non-admins get 403.
 */
const accessGuards = (access: Contract['access']) => {
	if (access === 'private') return [requerirSesion, requerirRol('admin')];
	if (access === 'session') return [requerirSesion];
	return [];
};

/**
 * Runs the anonymous function and answers JSON.
 * - The contract `cache` always applies when declared (public catalogs).
 * - The explicit shape sets its own status and headers; 204 (or no body)
 *   answers empty, as HTTP demands.
 * - Plain data uses the contract's first 2xx code (200 unless the contract
 *   documents another one, e.g. 201 for creations).
 */
const answer = async <T>(c: Context, contract: Contract, out: Out<T>): Promise<Response> => {
	// Cache first: it applies to every answer shape of this endpoint.
	if (contract.cache) c.header('Cache-Control', contract.cache);
	// Explicit shape: the function decided status and headers itself.
	if (out !== null && typeof out === 'object' && 'status' in (out as Record<string, unknown>)) {
		const shaped = out as { status: number; body?: T; headers?: Record<string, string> };
		// Custom headers first so they can never be swallowed by c.json.
		if (shaped.headers) for (const [k, v] of Object.entries(shaped.headers)) c.header(k, v);
		// 204 means "no content": answering with a body would break the contract.
		if (shaped.status === 204 || shaped.body === undefined) return c.body(null, shaped.status as 204);
		return c.json(shaped.body, shaped.status as 200);
	}
	// Plain data: the happy path. The code comes from the contract, not from the function.
	const code = (contract.codes.find((x) => x >= 200 && x < 300) ?? 200) as 200;
	return c.json(out as T, code);
};

/**
 * Normalizes any throw from the anonymous function (automatic catch).
 * - HTTPException and ErrorCampo pass through untouched: they already carry
 *   the exact status, code and field the client must see.
 * - Database errors map by SQLSTATE class (unique→409, bad data→400,
 *   connection down→503); internals never leak to the client.
 * - Anything else becomes a generic 500 with no details.
 * The global onError then renders the envelope; this catch guarantees the
 * normalization even when the sub-app runs outside createApp (tests).
 */
const normalizeThrow = (e: unknown): never => {
	if (e instanceof HTTPException || e instanceof ErrorCampo) throw e;
	throw fromDbError(e);
};

/**
 * Defines a whole endpoint from its contract and answers a ready Hono app.
 * It decides, in this order:
 * 1. Origin guard on writes with a session (CSRF).
 * 2. Access guards (session and/or admin role).
 * 3. The `rate` limit policy, when the contract declares one.
 * 4. Param/query/body validation from the contract `I` (malformed `:id`
 *    is 404 without oracle; bad query/body is 400 with the field).
 * 5. The anonymous function with validated inputs plus the caller.
 * 6. The JSON answer with the contract's code and cache.
 * Mount it with `app.route('/', myEndpoint)`: the contract already owns
 * the method and the path, so nothing is repeated.
 */
export const defineEndpoint = <P, Q, B, T>(
	contract: Contract,
	fn: (ctx: Ctx<P, Q, B>, c: Context) => Out<T> | Promise<Out<T>>
): Hono => {
	// A fresh sub-app per endpoint: it owns exactly one route (the contract's).
	const app = new Hono();
	// The contract may declare no inputs at all (I: {}); default to empty.
	const I = (contract as { I?: { params?: never; query?: never; body?: never } }).I ?? {};
	// Guards run before validation: no point validating an anonymous caller.
	const steps: Array<(c: Context, next: () => Promise<void>) => Promise<Response | void>> = [
		...writeGuards(contract.access, contract.method),
		...accessGuards(contract.access)
	];
	// Rate limit after identity: abuse is counted per caller, not per IP noise.
	if (contract.rate) steps.push(limitar(contract.rate as Parameters<typeof limitar>[0]));
	// Validation from the contract I: only the declared parts are checked,
	// so a GET without query and a POST with body share this same line.
	const validators = handler({
		...(I.params ? { params: I.params } : {}),
		...(I.query ? { query: I.query } : {}),
		...(I.body ? { body: I.body } : {}),
		handler: async (c: Context, input: { params?: P; query?: Q; body?: B }) => {
			// The caller is resolved once, here, so the function never touches cookies.
			let user: AuthUser | null = null;
			if (contract.access !== 'public') {
				try {
					user = usuarioDe(c);
				} catch {
					user = null;
				}
			}
			// The function runs inside the automatic catch: any throw leaves
			// normalized (4xx with meaning or generic 500), never raw.
			try {
				const out = await fn(
					{ params: (input.params ?? {}) as P, query: (input.query ?? {}) as Q, body: (input.body ?? {}) as B, user },
					c
				);
				return answer<T>(c, contract, out);
			} catch (e) {
				normalizeThrow(e);
				throw e;
			}
		}
	});
	// Validators run after guards: validated inputs reach only allowed callers.
	steps.push(...(validators as unknown as never[]));
	// The method comes from the contract, lowercased for Hono (get/post/...).
	const method = contract.method.toLowerCase() as 'get' | 'post' | 'patch' | 'put' | 'delete';
	(app as unknown as Record<string, (...a: unknown[]) => void>)[method](contract.path, ...steps);
	return app;
};
