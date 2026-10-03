// TYPE: Functional
// ROLE: LEGACY — soporte de las rutas viejas (muere con la última sin migrar).
// RESPONSIBILITY: Sostener validación params/query/body + paginación común
// hasta que el último routes.ts migre a defineEndpoint; entonces se borra.
// MAIN OPERATION: handler valida params/query/body y llama handler(c, input) tipado.

import type { Context, MiddlewareHandler, Handler } from 'hono';
import { vValidator } from '@hono/valibot-validator';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { PAGINATION_LIMITS, type BasePagination } from 'posta-shared';
// Traductor único de issues a español (toda la 400 sale de acá).
import { issuesToError, type IssueEntrada } from '../errors/valiboterrors.ts';

// `:id` malformado es 404 sin oráculo (igual que inexistente): el contrato
// no distingue "uuid inválido" de "no está", así nadie enumera nada.
/** Símbolo exportado `UuidParam`. */
export const UuidParam = v.object({ id: v.pipe(v.string(), v.uuid()) });

type Validation = {
	success: boolean;
	issues?: Array<{ message: string; type?: string; expected?: unknown; path?: Array<{ key?: unknown }> }>;
};

// 400 VALIDATION con mensaje en español y campo exacto (api/errors/).
// El envelope final es {error:{code:'VALIDATION',field,message}} (http.ts
// propaga cause.field); el campo también viaja dentro del message.
/** Símbolo exportado `badRequestHook`. */
export const badRequestHook = (label: string) => (r: Validation) => {
	if (!r.success) {
		const { message, field } = issuesToError((r.issues ?? []) as IssueEntrada[], label);
		throw new HTTPException(400, { message, cause: { field } });
	}
};

/**
 * Hook de validación de uuid en params: 404 si el id no es uuid válido.
 * @param r Resultado de la validación. @throws HTTPException 404 si falla.
 */
export const idNotFoundHook = (r: Validation) => {
	if (!r.success) throw new HTTPException(404, { message: 'No encontrado' });
};

// --- Query y paginación ---
// La query viaja como strings: limit/offset se declaran como entero en texto y
// paginacion() los convierte, acota y falla 400 con campo ante basura no numérica.
// Claves desconocidas se ignoran (la query no es sobre cerrado: proxies y el front agregan tracking).

/** Entrero en texto para la query (?limit=20): lo no numérico lo rechaza paginacion() con 400 y campo. */
export const EnteroQuery = (campo: string) =>
	v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, `${campo} no es entero`)), undefined);

/** Entradas limit/offset para componer cada query de listado. */
export const EntradasPaginacion = {
	limit: EnteroQuery('limit'),
	offset: EnteroQuery('offset')
};

/** Query base de un listado: solo limit/offset. */
export const PaginacionQuery = v.object({ ...EntradasPaginacion });

// Paginación común: convierte limit/offset ya validados, acota al máximo de la
// base (PAGINATION_LIMITS de posta-shared) y offset a ≥ 0. Basura no numérica =
// 400 VALIDATION con campo; fuera de rango se acota, no falla.
/** Símbolo exportado `paginacion`. */
export const paginacion = (
	q: { limit?: unknown; offset?: unknown },
	base: BasePagination = 'feed'
): { limit: number; offset: number } => {
	const cfg = PAGINATION_LIMITS[base];
	const entero = (raw: unknown, campo: string, defecto: number): number => {
		if (raw === undefined || raw === null || raw === '') return defecto;
		const n = typeof raw === 'number' ? raw : Number(String(raw).trim());
		if (!Number.isFinite(n) || !Number.isInteger(n))
			throw new HTTPException(400, {
				message: `Datos inválidos: ${campo}: ${campo} no es entero`,
				cause: { field: campo }
			});
		return n;
	};
	const nLimit = entero(q.limit, 'limit', cfg.defecto);
	const nOffset = entero(q.offset, 'offset', 0);
	return { limit: Math.min(cfg.maximo, Math.max(1, nLimit)), offset: Math.max(0, nOffset) };
};

// Headers de paginado en todos los listados (el total lo trae el servicio).
/** Símbolo exportado `paged`. */
export const paged = (c: Context, total: number | string, limit: number, offset: number): void => {
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(offset + limit < Number(total)));
};

// Fábrica: valida params (404), query (400 con campo) y body (400 con campo) con
// los mismos ganchos de siempre, y llama handler(c, input) con lo ya parseado.
// Sin esquemas es pasamanos. Devuelve tupla para que routes.ts la desparrame.
// Los `as never` en c.req.valid son solo nivel de tipos: hono exige el
// entorno genérico de la ruta para tipar valid(); en runtime el dato viene
// del vValidator que la propia fábrica montó, así que el cast no toca valores.
type Validated<P, Q, B> = { params: P; query: Q; body: B };
/**
 * Fábrica legacy de handlers con validación de params/query/body (solo rutas no migradas).
 * @example handler({ params, query, body, handler: (c, input) => ... })
 */
export const handler: {
	<P extends v.GenericSchema, Q extends v.GenericSchema, B extends v.GenericSchema>(opciones: {
		params: P;
		query: Q;
		body: B;
		handler: (c: Context, input: Validated<v.InferOutput<P>, v.InferOutput<Q>, v.InferOutput<B>>) => Response | Promise<Response>;
	}): [MiddlewareHandler, MiddlewareHandler, MiddlewareHandler, Handler];
	<P extends v.GenericSchema, Q extends v.GenericSchema>(opciones: {
		params: P;
		query: Q;
		handler: (c: Context, input: Validated<v.InferOutput<P>, v.InferOutput<Q>, never>) => Response | Promise<Response>;
	}): [MiddlewareHandler, MiddlewareHandler, Handler];
	<Q extends v.GenericSchema, B extends v.GenericSchema>(opciones: {
		query: Q;
		body: B;
		handler: (c: Context, input: Validated<never, v.InferOutput<Q>, v.InferOutput<B>>) => Response | Promise<Response>;
	}): [MiddlewareHandler, MiddlewareHandler, Handler];
	<Q extends v.GenericSchema>(opciones: {
		query: Q;
		handler: (c: Context, input: Validated<never, v.InferOutput<Q>, never>) => Response | Promise<Response>;
	}): [MiddlewareHandler, Handler];
	<P extends v.GenericSchema, B extends v.GenericSchema>(opciones: {
		params: P;
		body: B;
		handler: (c: Context, input: Validated<v.InferOutput<P>, never, v.InferOutput<B>>) => Response | Promise<Response>;
	}): [MiddlewareHandler, MiddlewareHandler, Handler];
	<P extends v.GenericSchema>(opciones: {
		params: P;
		handler: (c: Context, input: Validated<v.InferOutput<P>, never, never>) => Response | Promise<Response>;
	}): [MiddlewareHandler, Handler];
	<B extends v.GenericSchema>(opciones: {
		body: B;
		handler: (c: Context, input: Validated<never, never, v.InferOutput<B>>) => Response | Promise<Response>;
	}): [MiddlewareHandler, Handler];
	(opciones: {
		handler: (c: Context, input: Validated<never, never, never>) => Response | Promise<Response>;
	}): [Handler];
	(opciones: {
		params?: v.GenericSchema;
		query?: v.GenericSchema;
		body?: v.GenericSchema;
		handler: (c: Context, input: Validated<never, never, never>) => Response | Promise<Response>;
	}): Array<MiddlewareHandler | Handler>;
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
} = ((opciones: {
	params?: v.GenericSchema;
	query?: v.GenericSchema;
	body?: v.GenericSchema;
	handler: (c: Context, input: Validated<never, never, never>) => Response | Promise<Response>;
	// La implementación arma la tupla que cada overload promete; el `any`
	// evita que el chequeo de asignabilidad exija la tupla exacta acá.
}): any => {
	const pasos: Array<MiddlewareHandler | Handler> = [];
	if (opciones.params) pasos.push(vValidator('param', opciones.params, idNotFoundHook));
	if (opciones.query) pasos.push(vValidator('query', opciones.query, badRequestHook('query')));
	if (opciones.body) pasos.push(vValidator('json', opciones.body, badRequestHook('body')));
	pasos.push((async (c: Context) => {
		const input = {} as Validated<never, never, never>;
		if (opciones.params) (input as { params: unknown }).params = c.req.valid('param' as never);
		if (opciones.query) (input as { query: unknown }).query = c.req.valid('query' as never);
		if (opciones.body) (input as { body: unknown }).body = c.req.valid('json' as never);
		return opciones.handler(c, input);
	}) as Handler);
	return pasos;
});
