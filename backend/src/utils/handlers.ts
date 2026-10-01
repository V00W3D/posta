// TYPE: Functional
// ROLE: Fábrica de handlers con validación Valibot (404 params / 400 query-body) y paginación común.
// RESPONSIBILITY: Concentrar validación params/query/body, paginacion() y paginado() en un solo lugar.
// MAIN OPERATION: handler valida params/query/body y llama handler(c, datos) tipado.

import type { Context, MiddlewareHandler, Handler } from 'hono';
import { vValidator } from '@hono/valibot-validator';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { PAGINACION_LIMITS, type BasePaginacion } from 'posta-shared';

// `:id` malformado es 404 sin oráculo (igual que inexistente): el contrato
// no distingue "uuid inválido" de "no está", así nadie enumera nada.
export const UuidParam = v.object({ id: v.pipe(v.string(), v.uuid()) });

type Resultado = {
	success: boolean;
	issues?: Array<{ message: string; path?: Array<{ key?: unknown }> }>;
};

// 400 VALIDATION con el mismo detalle que el parseo manual (campo: motivo; etiqueta si no hay ruta).
// El envelope final es {error:{code:'VALIDATION',message}} (lo arma config/http.ts);
// el campo viaja dentro del message ("Datos inválidos: limit: ..."), igual que el resto del backend.
// 400 VALIDATION EX-03/FUND-03: el envelope final es
// {error:{code:'VALIDATION',field,message}} (http.ts propaga cause.field);
// el campo también viaja dentro del message ("Datos inválidos: limit: ...").
function detalle(r: Resultado, etiqueta: string): string {
	return (r.issues ?? [])
		.map((i) => {
			const path =
				(i.path ?? [])
					.map((p) => String(p.key ?? ''))
					.filter(Boolean)
					.join('.') || etiqueta;
			return `${path}: ${i.message}`;
		})
		.join('; ');
}

// Primer campo con issue (para `field` del envelope); cae a la etiqueta.
function campoDe(r: Resultado, etiqueta: string): string {
	return (
		(r.issues ?? [])
			.map((i) => (i.path ?? []).map((p) => String(p.key ?? '')).filter(Boolean).join('.'))
			.find(Boolean) || etiqueta
	);
}

const gancho400 = (etiqueta: string) => (r: Resultado) => {
	if (!r.success)
		throw new HTTPException(400, {
			message: `Datos inválidos: ${detalle(r, etiqueta)}`,
			cause: { field: campoDe(r, etiqueta) }
		});
};

const ganchoId404 = (r: Resultado) => {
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
// base (PAGINACION_LIMITS de posta-shared) y offset a ≥ 0. Basura no numérica =
// 400 VALIDATION con campo; fuera de rango se acota, no falla.
export function paginacion(
	q: { limit?: unknown; offset?: unknown },
	base: BasePaginacion = 'feed'
): { limit: number; offset: number } {
	const cfg = PAGINACION_LIMITS[base];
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
}

// Headers de paginado en todos los listados (el total lo trae el servicio).
export function paginado(c: Context, total: number | string, limit: number, offset: number): void {
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(offset + limit < Number(total)));
}

// Fábrica: valida params (404), query (400 con campo) y body (400 con campo) con
// los mismos ganchos de siempre, y llama handler(c, datos) con lo ya parseado.
// Sin esquemas es pasamanos. Devuelve tupla para que routes.ts la desparrame.
// Los `as never` en c.req.valid son solo nivel de tipos: hono exige el
// entorno genérico de la ruta para tipar valid(); en runtime el dato viene
// del vValidator que la propia fábrica montó, así que el cast no toca valores.
type Datos<P, Q, B> = { params: P; query: Q; body: B };
export function handler<
	P extends v.GenericSchema,
	Q extends v.GenericSchema,
	B extends v.GenericSchema
>(opciones: {
	params: P;
	query: Q;
	body: B;
	handler: (c: Context, datos: Datos<v.InferOutput<P>, v.InferOutput<Q>, v.InferOutput<B>>) => Response | Promise<Response>;
}): [MiddlewareHandler, MiddlewareHandler, MiddlewareHandler, Handler];
export function handler<P extends v.GenericSchema, Q extends v.GenericSchema>(opciones: {
	params: P;
	query: Q;
	handler: (c: Context, datos: Datos<v.InferOutput<P>, v.InferOutput<Q>, never>) => Response | Promise<Response>;
}): [MiddlewareHandler, MiddlewareHandler, Handler];
export function handler<Q extends v.GenericSchema, B extends v.GenericSchema>(opciones: {
	query: Q;
	body: B;
	handler: (c: Context, datos: Datos<never, v.InferOutput<Q>, v.InferOutput<B>>) => Response | Promise<Response>;
}): [MiddlewareHandler, MiddlewareHandler, Handler];
export function handler<Q extends v.GenericSchema>(opciones: {
	query: Q;
	handler: (c: Context, datos: Datos<never, v.InferOutput<Q>, never>) => Response | Promise<Response>;
}): [MiddlewareHandler, Handler];
export function handler<P extends v.GenericSchema, B extends v.GenericSchema>(opciones: {
	params: P;
	body: B;
	handler: (c: Context, datos: Datos<v.InferOutput<P>, never, v.InferOutput<B>>) => Response | Promise<Response>;
}): [MiddlewareHandler, MiddlewareHandler, Handler];
export function handler<P extends v.GenericSchema>(opciones: {
	params: P;
	handler: (c: Context, datos: Datos<v.InferOutput<P>, never, never>) => Response | Promise<Response>;
}): [MiddlewareHandler, Handler];
export function handler<B extends v.GenericSchema>(opciones: {
	body: B;
	handler: (c: Context, datos: Datos<never, never, v.InferOutput<B>>) => Response | Promise<Response>;
}): [MiddlewareHandler, Handler];
export function handler(opciones: {
	handler: (c: Context, datos: Datos<never, never, never>) => Response | Promise<Response>;
}): [Handler];
export function handler(opciones: {
	params?: v.GenericSchema;
	query?: v.GenericSchema;
	body?: v.GenericSchema;
	handler: (c: Context, datos: Datos<never, never, never>) => Response | Promise<Response>;
}): Array<MiddlewareHandler | Handler> {
	const pasos: Array<MiddlewareHandler | Handler> = [];
	if (opciones.params) pasos.push(vValidator('param', opciones.params, ganchoId404));
	if (opciones.query) pasos.push(vValidator('query', opciones.query, gancho400('query')));
	if (opciones.body) pasos.push(vValidator('json', opciones.body, gancho400('body')));
	pasos.push((async (c: Context) => {
		const datos = {} as Datos<never, never, never>;
		if (opciones.params) (datos as { params: unknown }).params = c.req.valid('param' as never);
		if (opciones.query) (datos as { query: unknown }).query = c.req.valid('query' as never);
		if (opciones.body) (datos as { body: unknown }).body = c.req.valid('json' as never);
		return opciones.handler(c, datos);
	}) as Handler);
	return pasos;
}
