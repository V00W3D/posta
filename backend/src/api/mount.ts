// TYPE: Functional
// ROLE: The only way to create endpoints: contract + anonymous function.
// RESPONSIBILITY: Translating a Contract into a Hono sub-app (guards from the
// contract itself, per-source validation, auto-catch, answer) with no doubt
// left: everything the code needs is declared in the contract.
// MAIN OPERATION: defineEndpoint(contract, fn) answers a ready Hono app.

import { Hono, type Context, type Env, type MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { ipOf, userOf, type AuthUser } from './middleware/auth.ts';
import type { Contract } from './contract.ts';
import { voicedOutcomes } from './contract.ts';
import { normalizeThrow } from './errors.ts';
import { runIdempotent } from './idempotency.ts';
import { readInputs, validatorsFor } from './middleware/validation.ts';
import type { CursorPage, OffsetPage } from './contract.ts';
import { parseCursor, parseOffset } from './contract.ts';
import { env } from '../env.ts';

/**
 * What the anonymous function receives: validated inputs plus the caller.
 * Only the sources the contract declares arrive; the rest never exist here.
 */
export type Ctx = {
	/** Validated route params (`/users/:id` → `{ id }`). `{}` when undeclared. */
	params: Record<string, unknown>;
	/** Validated query string (`?limit=20`). `{}` when undeclared. */
	query: Record<string, unknown>;
	/** Validated JSON body. `{}` when undeclared. */
	body: Record<string, unknown>;
	/** Validated multipart form (files travel as File). `{}` when undeclared. */
	form: Record<string, unknown>;
	/** Validated request headers. `{}` when undeclared. */
	headers: Record<string, unknown>;
	/** Validated cookies. `{}` when undeclared. */
	cookies: Record<string, unknown>;
	/**
	 * Parsed page when the contract declares `page` (GETs only).
	 * Offset shape carries limit+offset; cursor shape limit+cursor (null first).
	 * Null when the endpoint is not paginated.
	 */
	page: OffsetPage | CursorPage | null;
	/** The caller resolved from the session cookie. Null without session. */
	user: AuthUser | null;
};

/**
 * What the anonymous function may answer.
 * - Plain data: answered as JSON with the contract's 2xx code. This is the
 *   common case; most endpoints just `return` what they selected.
 * - Explicit shape: `{ status, body?, headers? }` for anything that is not a
 *   plain 200+JSON (201 with Location, 204 with no body, redirects).
 * - HTML shape: `{ status, html, headers? }` for server-rendered pages
 *   (share cards with og:*). Raw bytes travel as `body: Uint8Array`
 *   (images, exports) with the content type in `headers`.
 */
/** Símbolo exportado `Out`. */
export type Out<T = unknown> =
	| T
	| { status: number; body?: T; headers?: Record<string, string> }
	| { status: number; html: string; headers?: Record<string, string> };

/**
 * Detects the explicit shape: an object whose `status` is a NUMBER.
 * Plain data may carry a `status` key too (liveness answers `status:'ok'`),
 * so only a numeric status counts as explicit. Anything else is plain data.
 */
const isShaped = <T>(out: Out<T>): out is { status: number; body?: T; headers?: Record<string, string> } =>
	out !== null &&
	typeof out === 'object' &&
	typeof (out as Record<string, unknown>)['status'] === 'number';

/**
 * Detects the HTML shape: an explicit shape carrying `html` instead of data.
 * Used by server-rendered pages (share cards); never by JSON endpoints.
 */
const isHtml = <T>(out: Out<T>): out is { status: number; html: string; headers?: Record<string, string> } =>
	isShaped(out) && typeof (out as Record<string, unknown>)['html'] === 'string';

/**
 * Self-policing contract (dev/test only): when the contract declares `O`,
 * the plain-data answer is checked against it. A lying endpoint fails fast
 * with 500 instead of shipping a shape the docs deny. Off in prod for speed.
 */
const checkOutput = (contract: Contract, out: unknown): void => {
	if (!contract.O || env.BUN_MODE === 'prod') return;
	const r = v.safeParse(contract.O, out);
	if (!r.success)
		throw new HTTPException(500, {
			message: `Contrato roto: ${contract.method} ${contract.path} responde fuera de O (${r.issues.map((i) => i.message).join('; ')})`
		});
};

/**
 * Answers the request from what the function returned.
 * - The contract `cache` always applies when declared (public catalogs).
 * - The explicit shape sets its own status and headers; 204 (or no body)
 *   answers empty, as HTTP demands.
 * - Plain data uses the contract's first 2xx code (200 unless the contract
 *   documents another one, e.g. 201 for creations).
 */
const answer = async <T>(c: Context, contract: Contract, out: Out<T>): Promise<Response> => {
	// Cache first: it applies to every answer shape of this endpoint.
	if (contract.cache) c.header('Cache-Control', contract.cache);
	// HTML shape: server-rendered page (share cards with og:*).
	if (isHtml(out)) {
		if (out.headers) for (const [k, v] of Object.entries(out.headers)) c.header(k, v);
		return c.html(out.html, out.status as 200);
	}
	// Explicit shape: the function decided status and headers itself.
	if (isShaped(out)) {
		// Custom headers first so they can never be swallowed by c.json.
		if (out.headers) for (const [k, v] of Object.entries(out.headers)) c.header(k, v);
		// Raw bytes (images, exports): the content type travels in headers.
		// The exact view window (never the whole backing buffer).
		if (out.body instanceof Uint8Array) {
			const window = out.body.buffer.slice(out.body.byteOffset, out.body.byteOffset + out.body.byteLength) as ArrayBuffer;
			return c.body(window, out.status as 200);
		}
		// 204 means "no content": answering with a body would break the contract.
		if (out.status === 204 || out.body === undefined) return c.body(null, out.status as 204);
		return c.json(out.body, out.status as 200);
	}
	// Plain data: the happy path. The code comes from the contract, not from the function.
	// Self-policing: in dev/test the shape is checked against O before answering.
	checkOutput(contract, out);
	const voiced = voicedOutcomes(contract.outcomes ?? { 200: 'OK' });
	const code = Number(Object.keys(voiced).find((x) => Number(x) >= 200 && Number(x) < 300) ?? 200) as 200;
	return c.json(out as T, code);
};

/**
 * Registers the route on the sub-app.
 * Hono types routes with literal paths, so dynamic registration from a
 * contract string needs this single cast: it lives here (and only here),
 * so endpoint files never cast anything.
 */
const register = (app: Hono, method: string, path: string, handlers: MiddlewareHandler[]): void => {
	// HEAD has no shortcut in Hono: it goes through `on` like the old routes did.
	if (method === 'head') {
		app.on(['HEAD'], [path], ...handlers);
		return;
	}
	const anyApp = app as unknown as Record<string, (path: string, ...h: MiddlewareHandler[]) => void>;
	anyApp[method](path, ...handlers);
};
/**
 * Defines a whole endpoint from its contract and answers a ready Hono app.
 * It runs, in this order:
 * 1. The contract guards (read = run: origin, session, admin, limits).
 * 2. One validation per declared input (params→404, rest→400 with field).
 * 3. The anonymous function with validated inputs plus the caller.
 * 4. The JSON answer with the contract's code and cache.
 * Mount it with `app.route('/', myEndpoint)`: the contract already owns
 * the method and the path, so nothing is repeated.
 */
/** Símbolo exportado `defineEndpoint`. */
export const defineEndpoint = <T>(
	contract: Contract,
	fn: (ctx: Ctx, c: Context) => Out<T> | Promise<Out<T>>
): Hono<Env> => {
	// A fresh sub-app per endpoint: it owns exactly one route (the contract's).
	const app = new Hono();
	// Guards first: no point validating a caller the contract rejects.
	// A handler taking no `next` still fits MiddlewareHandler (fewer params).
	const voice: MiddlewareHandler = async (c, next) => {
		(c.set as (k: string, v: unknown) => void)('outcomes', voicedOutcomes(contract.outcomes ?? { 200: 'OK' }));
		(c.set as (k: string, v: unknown) => void)('opaque', contract.opaque ?? false);
		await next();
	};
	const steps: MiddlewareHandler[] = [voice, ...(contract.guards ?? []), ...validatorsFor(contract.I)];
	// Finally the function: validated inputs, resolved caller, JSON answer.
	// The contract outcomes ride the context so the error edge can voice
	// bare throws (empty message) with the declared human message.
	const run: MiddlewareHandler = async (c: Context) => {
		// The caller is resolved once, here, so the function never touches cookies.
		let user: AuthUser | null = null;
		try {
			user = userOf(c);
		} catch {
			user = null;
		}
		// The function runs inside the automatic catch: any throw leaves
		// normalized (4xx with meaning or generic 500), never raw.
		try {
			const entered = await readInputs(c, contract.I);
			// Pagination parses the raw query (no validator: manual parse gives
			// 400 with field and never fights the endpoint's own query schema).
			const raw = c.req.query() as Record<string, unknown>;
			const page = !contract.page
				? null
				: contract.page.kind === 'offset'
					? parseOffset(raw, contract.page.def, contract.page.max)
					: parseCursor(raw, contract.page.max);
			const ctx = { ...entered, page, user };
		 // Idempotent writes replay the stored answer instead of rerunning.
			// Scope is the caller (or the IP on public ones, same as limits).
			const safe = contract.method === 'GET' || contract.method === 'HEAD';
		if (!(contract.idempotent ?? !safe)) return answer<T>(c, contract, await fn(ctx, c));
			const owner = user?.userId ?? `ip:${ipOf(c)}`;
			return runIdempotent(c, owner, entered.body, async () => answer<T>(c, contract, await fn(ctx, c)));
		} catch (e) {
			normalizeThrow(e);
			throw e;
		}
	};
	// One documented cast for the dynamic method: Hono wants literal paths.
	register(app, contract.method.toLowerCase(), contract.path, [...steps, run]);
	return app;
};
