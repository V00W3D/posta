// TYPE: Functional
// ROLE: La única manera de responder en los endpoints.
// RESPONSIBILITY: Convertir lo que devuelve la función anónima en el
// Response JSON con el código y el caché del contrato.
// MAIN OPERATION: answer(c, contract, out) responde según la forma.

import type { Context } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import type { Contract } from './contract.ts';
import { env } from '../config/env.ts';

/**
 * What the anonymous function may answer.
 * - Plain data: answered as JSON with the contract's 2xx code. This is the
 *   common case; most endpoints just `return` what they selected.
 * - Explicit shape: `{ status, body?, headers? }` for anything that is not a
 *   plain 200+JSON (201 with Location, 204 with no body, redirects).
 */
export type Out<T = unknown> = T | { status: number; body?: T; headers?: Record<string, string> };

/**
 * Detects the explicit shape (an object with its own `status`).
 * Anything else is plain data, even objects without `status`.
 */
const isShaped = <T>(out: Out<T>): out is { status: number; body?: T; headers?: Record<string, string> } =>
	out !== null && typeof out === 'object' && 'status' in (out as Record<string, unknown>);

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
export const answer = async <T>(c: Context, contract: Contract, out: Out<T>): Promise<Response> => {
	// Cache first: it applies to every answer shape of this endpoint.
	if (contract.cache) c.header('Cache-Control', contract.cache);
	// Explicit shape: the function decided status and headers itself.
	if (isShaped(out)) {
		// Custom headers first so they can never be swallowed by c.json.
		if (out.headers) for (const [k, v] of Object.entries(out.headers)) c.header(k, v);
		// 204 means "no content": answering with a body would break the contract.
		if (out.status === 204 || out.body === undefined) return c.body(null, out.status as 204);
		return c.json(out.body, out.status as 200);
	}
	// Plain data: the happy path. The code comes from the contract, not from the function.
	// Self-policing: in dev/test the shape is checked against O before answering.
	checkOutput(contract, out);
	const code = (contract.codes.find((x) => x >= 200 && x < 300) ?? 200) as 200;
	return c.json(out as T, code);
};
