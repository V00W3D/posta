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
 * De dónde viene una entrada. Se declara por adelantado para que body, query y params nunca se mezclen.
 */
export type InputSource = 'params' | 'query' | 'body' | 'form' | 'headers' | 'cookies';

/**
 * Una entrada declarada: de dónde viene más el esquema Valibot que valida justo esa fuente.
 */
export type ContractInput = {
	/** Transporte por el que viaja la entrada. */
	from: InputSource;
	/** Esquema Valibot que valida justo esa fuente. */
	schema: v.GenericSchema;
};

/**
 * Contrato completo de un endpoint. Llama a sus guards en orden, declara cada entrada con su origen y documenta códigos, mensajes y ejemplos.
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
/** Símbolo exportado `PageSpec`. */
export type PageSpec =
	| { kind: 'offset'; def: number; max: number }
	| { kind: 'cursor'; by: string; max: number };

/** Página offset parseada: lista para usar en `limit()`/`offset()`. */
export type OffsetPage = { limit: number; offset: number };

/** Página por cursor parseada: `cursor` null significa primera página. */
export type CursorPage = { limit: number; cursor: string | null };

/**
 * Parsea limit/offset del query, topado al máximo del contrato.
 * @param query Query crudo. @param def Límite por defecto. @param max Máximo permitido.
 * @returns Página offset lista para Drizzle. @throws HTTPException 400 si hay basura.
 */
/** Símbolo exportado `parseOffset`. */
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
 * Parsea limit/cursor del query, topado al máximo del contrato.
 * @param query Query crudo. @param max Máximo permitido.
 * @returns Página por cursor (cursor null = primera). @throws HTTPException 400 si hay basura.
 */
/** Símbolo exportado `parseCursor`. */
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
 * Responde una página offset: ítems más headers de total.
 * @param c Contexto Hono. @param items Ítems de la página. @param total Total del conteo. @param page Página parseada.
 * @returns Respuesta JSON 200 con `X-Total-Count` y `X-Has-More`.
 */
/** Símbolo exportado `answerOffset`. */
export const answerOffset = <T>(c: Context, items: T[], total: number, page: OffsetPage): Response => {
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + items.length < total));
	return c.json(items, 200);
};

/**
 * Responde una página por cursor: ítems más próximo cursor (null = última).
 * @param c Contexto Hono. @param rows Filas (limit+1 para detectar más). @param limit Límite pedido. @param take Extrae el valor `by` del ítem.
 * @returns Respuesta JSON 200 con `{ items, next }`.
 */
/** Símbolo exportado `answerCursor`. */
export const answerCursor = <T>(c: Context, rows: T[], limit: number, take: (item: T) => string): Response => {
	const hasMore = rows.length > limit;
	const items = hasMore ? rows.slice(0, limit) : rows;
	const next = hasMore ? take(items[items.length - 1] as T) : null;
	return c.json({ items, next }, 200);
};
