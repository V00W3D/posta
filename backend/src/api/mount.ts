// TYPE: Functional
// ROLE: The only way to create endpoints: contract + anonymous function.
// RESPONSIBILITY: Translating a posta-shared Contract into a Hono sub-app
// (validation, access, limit, cache, auto-catch) with zero boilerplate.
// MAIN OPERATION: defineEndpoint(contract, fn) answers a ready Hono app.

import { Hono, type Context } from 'hono';
import type * as v from 'valibot';
import { handler } from '../utils/handlers.ts';
import { usuarioDe, type AuthUser } from '../modules/auth/guard.ts';
import type { Contract } from 'posta-shared';
import { answer, type Out } from './answer.ts';
import { normalizeThrow } from './errors/throws.ts';
import { guardsFor } from './middlewares/guards.ts';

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

/** Any declared inputs: each part is optional, so `I: {}` means "nothing enters". */
type AnyInputs = { params?: v.GenericSchema; query?: v.GenericSchema; body?: v.GenericSchema };

/**
 * Defines a whole endpoint from its contract and answers a ready Hono app.
 * It decides, in this order:
 * 1. The middleware chain from middlewares/guards.ts (origin on writes,
 *    session/admin access, `rate` limit policy).
 * 2. Param/query/body validation from the contract `I` (malformed `:id`
 *    is 404 without oracle; bad query/body is 400 with the field).
 * 3. The anonymous function with validated inputs plus the caller.
 * 4. The JSON answer with the contract's code and cache.
 * Mount it with `app.route('/', myEndpoint)`: the contract already owns
 * the method and the path, so nothing is repeated.
 */
export const defineEndpoint = <P, Q, B, T>(
	contract: Contract,
	fn: (ctx: Ctx<P, Q, B>, c: Context) => Out<T> | Promise<Out<T>>
): Hono => {
	// A fresh sub-app per endpoint: it owns exactly one route (the contract's).
	const app = new Hono();
	// Only the declared parts are validated, so a GET without query and a
	// POST with body share this same line with no special cases.
	const I = (contract as { I?: AnyInputs }).I ?? {};
	// The full middleware chain comes composed from middlewares/guards.ts.
	const steps: Array<(c: Context, next: () => Promise<void>) => Promise<Response | void>> = [...guardsFor(contract)];
	// Validation from the contract I, then the function with its caller.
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
