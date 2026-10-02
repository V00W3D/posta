// TYPE: Contract
// ROLE: The single shape every endpoint contract must satisfy.
// RESPONSIBILITY: Declaring what a contract carries (route, access, I/O,
// codes, messages, examples) so `mount` can run it with zero boilerplate.
// DEFINED: Access, Inputs, Contract.

import type * as v from 'valibot';

/**
 * Who may call the endpoint:
 * - `public`: no middleware, anyone can call.
 * - `session`: the caller needs an open session (cookie).
 * - `private`: the caller needs an open session AND the admin role.
 */
export type Access = 'public' | 'session' | 'private';

/**
 * Validated inputs of the contract. Each part is a Valibot schema from shared.
 * Anything not declared here never reaches the anonymous function.
 */
export type Inputs<
	P extends v.GenericSchema | never = never,
	Q extends v.GenericSchema | never = never,
	B extends v.GenericSchema | never = never
> = {
	params?: P;
	query?: Q;
	body?: B;
};

/**
 * A full endpoint contract: route + access + I/O + codes + messages + examples.
 * `codes`/`messages` make errors part of the contract (reglas-manejo-de-errores §22),
 * `examples` keep the contract autodescriptive (reglas-api-rest §9).
 */
export type Contract<
	P extends v.GenericSchema | never = never,
	Q extends v.GenericSchema | never = never,
	B extends v.GenericSchema | never = never
> = {
	path: string;
	method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE' | 'HEAD';
	access: Access;
	/** Rate-limit policy name (FUND-11). No value means no limit. */
	rate?: string;
	/** Literal Cache-Control for public responses (catalogs, share cards). */
	cache?: string;
	I: Inputs<P, Q, B>;
	/** Schema of the 2xx response (documents today, validates tomorrow). */
	O?: v.GenericSchema;
	codes: number[];
	messages: string[];
	examples?: Array<{ title: string; sends?: unknown; answers: unknown; code: number }>;
};
