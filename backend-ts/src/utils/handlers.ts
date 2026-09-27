// TYPE: Functional
// ROLE: Fábrica de handlers con validación Valibot (400 body / 404 param).
// RESPONSIBILITY: Concentrar gancho400 + UuidParam en una sola llamada por endpoint.
// MAIN OPERATION: crearHandler valida params/body/query y llama handler(c, datos) tipado.

import type { Context, MiddlewareHandler, Handler } from 'hono';
import { vValidator } from '@hono/valibot-validator';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// `:id` malformado es 404 sin oráculo (igual que inexistente): el contrato
// no distingue "uuid inválido" de "no está", así nadie enumera nada.
export const UuidParam = v.object({ id: v.pipe(v.string(), v.uuid()) });

type Resultado = {
	success: boolean;
	issues?: Array<{ message: string; path?: Array<{ key?: unknown }> }>;
};

// 400 VALIDATION con el mismo detalle que el parseo manual (campo: motivo; etiqueta si no hay ruta).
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

const gancho400 = (r: Resultado) => {
	if (!r.success) throw new HTTPException(400, { message: `Datos inválidos: ${detalle(r, 'body')}` });
};

const ganchoId404 = (r: Resultado) => {
	if (!r.success) throw new HTTPException(404, { message: 'No encontrado' });
};

// Fábrica: valida params (404) y body (400) con los mismos ganchos de siempre,
// query manual con etiqueta 'query' (igual que zona-verificar), y llama
// handler(c, datos) con lo ya parseado. Sin esquemas es pasamanos.
// Los `as never` en c.req.valid son solo nivel de tipos: hono exige el
// entorno genérico de la ruta para tipar valid(); en runtime el dato viene
// del vValidator que la propia fábrica montó, así que el cast no toca valores.
// Fábrica: valida params (404) y body (400) con los mismos ganchos de siempre
// y llama handler(c, datos) con lo ya parseado. Sin esquemas es pasamanos.
// Devuelve tupla para que routes.ts la desparrame (método+path → handler).
// Los `as never` en c.req.valid son solo nivel de tipos: hono exige el
// entorno genérico de la ruta para tipar valid(); en runtime el dato viene
// del vValidator que la propia fábrica montó, así que el cast no toca valores.
export function crearHandler<P extends v.GenericSchema, B extends v.GenericSchema>(opciones: {
	params: P;
	body: B;
	handler: (c: Context, datos: { params: v.InferOutput<P>; body: v.InferOutput<B> }) => Response | Promise<Response>;
}): [MiddlewareHandler, MiddlewareHandler, Handler];
export function crearHandler<P extends v.GenericSchema>(opciones: {
	params: P;
	handler: (c: Context, datos: { params: v.InferOutput<P>; body: never }) => Response | Promise<Response>;
}): [MiddlewareHandler, Handler];
export function crearHandler<B extends v.GenericSchema>(opciones: {
	body: B;
	handler: (c: Context, datos: { params: never; body: v.InferOutput<B> }) => Response | Promise<Response>;
}): [MiddlewareHandler, Handler];
export function crearHandler(opciones: {
	handler: (c: Context, datos: { params: never; body: never }) => Response | Promise<Response>;
}): [Handler];
export function crearHandler(opciones: {
	params?: v.GenericSchema;
	body?: v.GenericSchema;
	handler: (c: Context, datos: { params: never; body: never }) => Response | Promise<Response>;
}): Array<MiddlewareHandler | Handler> {
	const pasos: Array<MiddlewareHandler | Handler> = [];
	if (opciones.params) pasos.push(vValidator('param', opciones.params, ganchoId404));
	if (opciones.body) pasos.push(vValidator('json', opciones.body, gancho400));
	pasos.push((async (c: Context) => {
		const datos = {} as { params: never; body: never };
		if (opciones.params) (datos as { params: unknown }).params = c.req.valid('param' as never);
		if (opciones.body) (datos as { body: unknown }).body = c.req.valid('json' as never);
		return opciones.handler(c, datos);
	}) as Handler);
	return pasos;
}
