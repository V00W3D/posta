// TYPE: Functional
// ROLE: La única validación de entradas por fuente.
// RESPONSIBILITY: Construir un validador por cada input declarado y leer
// las fuentes ya validadas, para que mount.ts solo orqueste.
// MAIN OPERATION: validatorsFor(I) arma middlewares; readInputs(c, I) lee.

import type { Context, MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { vValidator } from '@hono/valibot-validator';
import { issuesToError, type IssueEntrada } from '../errors/valiboterrors.ts';
import type { ContractInput } from '../contract.ts';
import type { Ctx } from '../mount.ts';

type Validation = {
	success: boolean;
	issues?: Array<{ message: string; type?: string; expected?: unknown; path?: Array<{ key?: unknown }> }>;
};

// 400 VALIDATION con mensaje en español y campo exacto (api/errors/).
const badRequestHook = (label: string) => (r: Validation) => {
	if (!r.success) {
		const { message, field } = issuesToError((r.issues ?? []) as IssueEntrada[], label);
		throw new HTTPException(400, { message, cause: { field } });
	}
};

// `:id` malformado es 404 sin oráculo (igual que inexistente).
const idNotFoundHook = (r: Validation) => {
	if (!r.success) throw new HTTPException(404, { message: 'No encontrado' });
};

/**
 * Hono validator target for each declared source.
 * Params fail with 404 without oracle (same as missing); forms fail like
 * bodies (400 with field); the rest fail with 400 carrying the exact field.
 */
const targetOf = (from: ContractInput['from']) => {
	if (from === 'params') return 'param' as const;
	if (from === 'query') return 'query' as const;
	if (from === 'body') return 'json' as const;
	if (from === 'form') return 'form' as const;
	if (from === 'headers') return 'header' as const;
	return 'cookie' as const;
};

/**
 * Builds one validation middleware per declared input.
 * Each source is checked with its own schema before the function runs,
 * so body, query and params can never mix or arrive untyped.
 */
/** Símbolo exportado `validatorsFor`. */
export const validatorsFor = (I: ContractInput[]): MiddlewareHandler[] =>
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
/** Símbolo exportado `readInputs`. */
export const readInputs = async (c: Context, I: ContractInput[]): Promise<Omit<Ctx, 'user' | 'page'>> => {
	// The source names match the Ctx keys on purpose, so no mapping table is needed.
	const out: Record<string, Record<string, unknown>> = { params: {}, query: {}, body: {}, form: {}, headers: {}, cookies: {} };
	for (const input of I) {
		// Hono types valid() per literal target; the union needs one cast here.
		out[input.from] = (await c.req.valid(targetOf(input.from) as never)) as Record<string, unknown>;
	}
	return out as unknown as Omit<Ctx, 'user' | 'page'>;
};
