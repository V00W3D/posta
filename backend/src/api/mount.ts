// TYPE: Functional
// ROLE: The only way to create endpoints: contract + anonymous function.
// RESPONSIBILITY: Translating a Contract into a Hono sub-app (guards from the
// contract itself, per-source validation, auto-catch, answer) with no doubt
// left: everything the code needs is declared in the contract.
// MAIN OPERATION: defineEndpoint(contract, fn) answers a ready Hono app.

import { Hono, type Context, type Env, type MiddlewareHandler } from 'hono';
import { vValidator } from '@hono/valibot-validator';
import { badRequestHook, idNotFoundHook } from '../utils/handlers.ts';
import { ipDe, usuarioDe, type AuthUser } from '../modules/auth/guard.ts';
import type { Contract, ContractInput } from './contract.ts';
import { answer, type Out } from './answer.ts';
import { normalizeThrow } from './errors/throws.ts';
import { runIdempotent } from './idem.ts';
import type { CursorPage, OffsetPage } from './page.ts';
import { parseCursor, parseOffset } from './page.ts';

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
 * Hono validator target for each declared source.
 * Params fail with 404 without oracle (same as missing); the rest fail
 * with 400 carrying the exact field.
 */
const targetOf = (from: ContractInput['from']) => {
	if (from === 'params') return 'param' as const;
	if (from === 'query') return 'query' as const;
	if (from === 'body') return 'json' as const;
	if (from === 'headers') return 'header' as const;
	return 'cookie' as const;
};

/**
 * Builds one validation middleware per declared input.
 * Each source is checked with its own schema before the function runs,
 * so body, query and params can never mix or arrive untyped.
 */
const validatorsFor = (I: ContractInput[]): MiddlewareHandler[] =>
	I.map((input) =>
		vValidator(
			targetOf(input.from),
			input.schema,
			input.from === 'params' ? idNotFoundHook : badRequestHook(input.from)
		)
	);

/**
 * Reads back every validated source after the middlewares ran.
 * Undeclared sources stay `{}`: the function cannot see what the contract
 * did not declare, which is exactly the point of the contract.
 */
const readInputs = async (c: Context, I: ContractInput[]): Promise<Omit<Ctx, 'user'>> => {
	// The source names match the Ctx keys on purpose, so no mapping table is needed.
	const out: Record<string, Record<string, unknown>> = { params: {}, query: {}, body: {}, headers: {}, cookies: {} };
	for (const input of I) out[input.from] = (await c.req.valid(targetOf(input.from) as never)) as Record<string, unknown>;
	return out as unknown as Omit<Ctx, 'user'>;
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
export const defineEndpoint = <T>(
	contract: Contract,
	fn: (ctx: Ctx, c: Context) => Out<T> | Promise<Out<T>>
): Hono<Env> => {
	// A fresh sub-app per endpoint: it owns exactly one route (the contract's).
	const app = new Hono();
	// Guards first: no point validating a caller the contract rejects.
	// A handler taking no `next` still fits MiddlewareHandler (fewer params).
	const steps: MiddlewareHandler[] = [...contract.guards, ...validatorsFor(contract.I)];
	// Finally the function: validated inputs, resolved caller, JSON answer.
	const run: MiddlewareHandler = async (c: Context) => {
		// The caller is resolved once, here, so the function never touches cookies.
		let user: AuthUser | null = null;
		try {
			user = usuarioDe(c);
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
			if (!contract.idempotent) return answer<T>(c, contract, await fn(ctx, c));
			const owner = user?.userId ?? `ip:${ipDe(c)}`;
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
