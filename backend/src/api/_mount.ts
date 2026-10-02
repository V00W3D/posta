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
import { fromDbError } from './_db-errors.ts';

/**
 * What the anonymous function receives: validated inputs plus the caller.
 * `user` is null on public contracts; never null on session/private ones.
 */
export type Ctx<P = never, Q = never, B = never> = {
	params: P;
	query: Q;
	body: B;
	user: AuthUser | null;
};

/**
 * What the anonymous function may answer: plain data (answered with the
 * contract's 2xx code) or the explicit shape (custom status/headers,
 * e.g. 201+Location, 204, redirects).
 */
export type Out<T = unknown> = T | { status: number; body?: T; headers?: Record<string, string> };

/** Middleware chain for writes with a session (same rule routes.ts always used). */
const writeGuards = (access: Contract['access'], method: Contract['method']) =>
	access !== 'public' && method !== 'GET' && method !== 'HEAD' ? [exigirOrigen] : [];

/** Middleware chain for the contract access level. */
const accessGuards = (access: Contract['access']) => {
	if (access === 'private') return [requerirSesion, requerirRol('admin')];
	if (access === 'session') return [requerirSesion];
	return [];
};

/**
 * Runs the anonymous function and answers JSON.
 * Plain data uses the contract's 2xx code; the explicit shape sets its own
 * status and headers (cache from the contract always applies when declared).
 */
const answer = async <T>(c: Context, contract: Contract, out: Out<T>): Promise<Response> => {
	if (contract.cache) c.header('Cache-Control', contract.cache);
	if (out !== null && typeof out === 'object' && 'status' in (out as Record<string, unknown>)) {
		const shaped = out as { status: number; body?: T; headers?: Record<string, string> };
		if (shaped.headers) for (const [k, v] of Object.entries(shaped.headers)) c.header(k, v);
		if (shaped.status === 204 || shaped.body === undefined) return c.body(null, shaped.status as 204);
		return c.json(shaped.body, shaped.status as 200);
	}
	const code = (contract.codes.find((x) => x >= 200 && x < 300) ?? 200) as 200;
	return c.json(out as T, code);
};

/**
 * Normalizes any throw from the anonymous function (automatic catch).
 * HTTPException and ErrorCampo pass through; database errors map by SQLSTATE
 * class; anything else becomes a generic 500 with no leaked details.
 */
const normalizeThrow = (e: unknown): never => {
	if (e instanceof HTTPException || e instanceof ErrorCampo) throw e;
	throw fromDbError(e);
};

/**
 * Defines a whole endpoint from its contract and answers a ready Hono app.
 * It decides: param/query/body validation from the contract, middlewares from
 * `access` (public: none; session: session (+origin on writes); private:
 * admin), the `rate` limit policy and `cache`. Mount it with `app.route()`.
 */
export const defineEndpoint = <P, Q, B, T>(
	contract: Contract,
	fn: (ctx: Ctx<P, Q, B>, c: Context) => Out<T> | Promise<Out<T>>
): Hono => {
	const app = new Hono();
	const I = (contract as { I?: { params?: never; query?: never; body?: never } }).I ?? {};
	const steps: Array<(c: Context, next: () => Promise<void>) => Promise<Response | void>> = [
		...writeGuards(contract.access, contract.method),
		...accessGuards(contract.access)
	];
	if (contract.rate) steps.push(limitar(contract.rate as Parameters<typeof limitar>[0]));
	const validators = handler({
		...(I.params ? { params: I.params } : {}),
		...(I.query ? { query: I.query } : {}),
		...(I.body ? { body: I.body } : {}),
		handler: async (c: Context, datos: { params?: P; query?: Q; body?: B }) => {
			let user: AuthUser | null = null;
			if (contract.access !== 'public') {
				try {
					user = usuarioDe(c);
				} catch {
					user = null;
				}
			}
			let out: Out<T>;
			try {
				out = await fn(
					{ params: (datos.params ?? {}) as P, query: (datos.query ?? {}) as Q, body: (datos.body ?? {}) as B, user },
					c
				);
				return answer<T>(c, contract, out);
			} catch (e) {
				normalizeThrow(e);
				throw e;
			}
		}
	});
	steps.push(...(validators as unknown as never[]));
	const method = contract.method.toLowerCase() as 'get' | 'post' | 'patch' | 'put' | 'delete';
	(app as unknown as Record<string, (...a: unknown[]) => void>)[method](contract.path, ...steps);
	return app;
};
