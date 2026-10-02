// TYPE: Contract
// ROLE: La forma de todo contrato de endpoint: no deja dudas al código.
// RESPONSIBILITY: Declarar ruta, guards, entradas con origen, paginación,
// salida, códigos, mensajes y ejemplos para que `defineEndpoint` ejecute sin
// leer nada más. Cada archivo de api/* define el suyo adentro. La paginación
// vive acá porque es parte del contrato (qué modo) + su ejecución (parsear y
// responder), no dos cosas separadas.
// DEFINED: InputSource, ContractInput, Contract, PageSpec, OffsetPage, CursorPage.

import type { Context, MiddlewareHandler } from 'hono';
import { HTTPException } from 'hono/http-exception';
import type * as v from 'valibot';

/**
 * Where an input travels. Declared upfront so body, query and params never
 * mix: each source is validated with its own schema before reaching the code.
 */
export type InputSource = 'params' | 'query' | 'body' | 'form' | 'headers' | 'cookies';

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
	/**
	 * Every outcome: HTTP code → human message in rioplatense.
	 * Documents the contract (OpenAPI) AND answers automatically: throwing a
	 * bare status (e.g. `throw new HTTPException(404)`) responds with the
	 * message declared here; passing your own message always wins.
	 */
	outcomes: Record<number, string>;
	examples?: Array<{ title: string; sends?: unknown; answers: unknown; code: number }>;
};

/**
 * Pagination mode declared in the contract (GETs only).
 * - `offset`: classic page with total (admin tables, page jumps). Costs one
 *   COUNT per listing (~3ms on 6k rows, degrades on deep pages).
 * - `cursor`: keyset on the `by` column (infinite scroll). One query, constant
 *   time, no total: the client follows `next` instead of counting.
 */
export type PageSpec =
	| { kind: 'offset'; def: number; max: number }
	| { kind: 'cursor'; by: string; max: number };

/** Parsed offset page: ready to use in `limit()`/`offset()`. */
export type OffsetPage = { limit: number; offset: number };

/** Parsed cursor page: `cursor` null means "first page". */
export type CursorPage = { limit: number; cursor: string | null };

/**
 * Parses limit/offset from the query, capped to the contract maximum.
 * Garbage fails with 400 carrying the field (same rule as paginacion()).
 */
export const parseOffset = (query: Record<string, unknown>, def: number, max: number): OffsetPage => {
	const toInt = (v: unknown, name: string): number | undefined => {
		if (v === undefined) return undefined;
		if (typeof v !== 'string' || !/^-?\d+$/.test(v))
			throw new HTTPException(400, { message: `Datos inválidos: ${name}: entero`, cause: { field: name } });
		return Number(v);
	};
	const limit = Math.min(max, Math.max(1, toInt(query['limit'], 'limit') ?? def));
	const offset = Math.max(0, toInt(query['offset'], 'offset') ?? 0);
	return { limit, offset };
};

/**
 * Parses limit/cursor from the query, capped to the contract maximum.
 * The cursor is opaque to the server shape: the endpoint decides its encoding
 * (usually the last seen `by` value); here it only travels through.
 */
export const parseCursor = (query: Record<string, unknown>, max: number): CursorPage => {
	const raw = query['limit'];
	let limit = max;
	if (raw !== undefined) {
		if (typeof raw !== 'string' || !/^-?\d+$/.test(raw))
			throw new HTTPException(400, { message: 'Datos inválidos: limit: entero', cause: { field: 'limit' } });
		limit = Math.min(max, Math.max(1, Number(raw)));
	}
	const cursor = query['cursor'];
	if (cursor !== undefined && typeof cursor !== 'string')
		throw new HTTPException(400, { message: 'Datos inválidos: cursor: texto', cause: { field: 'cursor' } });
	return { limit, cursor: (cursor as string | undefined) ?? null };
};

/**
 * Answers an offset page: items plus total headers.
 * `X-Has-More` is false on the last page so the client stops asking.
 */
export const answerOffset = <T>(c: Context, items: T[], total: number, page: OffsetPage): Response => {
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + items.length < total));
	return c.json(items, 200);
};

/**
 * Answers a cursor page: items plus the next cursor (null = last page).
 * Ask for `limit + 1` rows: the extra row proves there is more without a
 * COUNT, and it never travels to the client. `take` picks the `by` value.
 */
export const answerCursor = <T>(c: Context, rows: T[], limit: number, take: (item: T) => string): Response => {
	const hasMore = rows.length > limit;
	const items = hasMore ? rows.slice(0, limit) : rows;
	const next = hasMore ? take(items[items.length - 1] as T) : null;
	return c.json({ items, next }, 200);
};
