// TYPE: Contract
// ROLE: La forma de todo contrato de endpoint: no deja dudas al código.
// RESPONSIBILITY: Declarar ruta, guards, entradas con origen, salida,
// códigos, mensajes y ejemplos para que `defineEndpoint` ejecute sin leer
// nada más. Cada archivo de api/* define el suyo adentro.
// DEFINED: InputSource, ContractInput, Contract.

import type { MiddlewareHandler } from 'hono';
import type * as v from 'valibot';
import type { PageSpec } from './page.ts';

/**
 * Where an input travels. Declared upfront so body, query and params never
 * mix: each source is validated with its own schema before reaching the code.
 */
export type InputSource = 'params' | 'query' | 'body' | 'headers' | 'cookies';

/**
 * A single declared input: where it comes from plus the Valibot schema that
 * validates exactly that source. Undeclared sources never reach the function.
 */
export type ContractInput = {
	/** The transport the input travels in. */
	from: InputSource;
	/** Valibot schema validating exactly that source. */
	schema: v.GenericSchema;
};

/**
 * A full endpoint contract. It calls its guards directly (no access strings
 * to interpret: what you read is what runs), declares every input with its
 * source, and documents codes, messages and examples for OpenAPI/Scalar.
 */
export type Contract = {
	path: string;
	method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE' | 'HEAD';
	/** Short human summary (OpenAPI/Scalar). */
	summary: string;
	/** Group in the docs (OpenAPI/Scalar tags). */
	tags: string[];
	/** Middlewares in run order: origin, session, admin, limits. Read = run. */
	guards: MiddlewareHandler[];
	/** Every input with its source. Empty means nothing enters. */
	I: ContractInput[];
	/**
	 * Idempotent write (POST/PATCH/PUT/DELETE only): declares Idempotency-Key
	 * handling (uuid v4, 24h, same key + other body → 422) without code.
	 */
	idempotent?: boolean;
	/** Pagination mode (GETs only): offset with total or cursor without. */
	page?: PageSpec;
	/** Schema of the 2xx response (documents today, validates tomorrow). */
	O?: v.GenericSchema;
	/** Literal Cache-Control for public responses (catalogs, share cards). */
	cache?: string;
	codes: number[];
	messages: string[];
	examples?: Array<{ title: string; sends?: unknown; answers: unknown; code: number }>;
};
