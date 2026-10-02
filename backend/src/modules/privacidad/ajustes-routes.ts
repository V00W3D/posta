// TYPE: Functional
// ROLE: Endpoints GET/PATCH /me/ajustes (PRIV-02).
// RESPONSIBILITY: Leer y guardar ajustes parciales validados con el esquema compartido.
// MAIN OPERATION: ajustesGetHandler devuelve fusionados; ajustesPatchHandler valida y fusiona.

import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { userAjustes } from '../../schema.ts';
import { chequearAjustesPatch, ErrorCampo } from 'posta-shared';
import { handler } from '../../api/validation.ts';
import { usuarioDe } from '../auth/guard.ts';
import { leerAjustes } from './ajustes.ts';

// Propósito: exponer los ajustes propios; PATCH parcial con 400 por campo.
// Si falla la validación, nada se guarda.
export const ajustesGetHandler = handler({
	handler: async (c) => {
		const me = usuarioDe(c);
		return c.json(await leerAjustes(me.userId), 200);
	}
});

export const ajustesPatchHandler = handler({
	handler: async (c) => {
		const me = usuarioDe(c);
		let body: unknown = {};
		try {
			body = await c.req.json();
		} catch {
			throw new HTTPException(400, { message: 'Datos inválidos: cuerpo JSON requerido' });
		}
		let patch: ReturnType<typeof chequearAjustesPatch>;
		try {
			patch = chequearAjustesPatch(body);
		} catch (e) {
			if (e instanceof ErrorCampo)
				throw new HTTPException(400, { message: `Datos inválidos: ${e.campo}: ${e.message}` });
			throw e;
		}
		const actual = await leerAjustes(me.userId);
		const nuevo = { ...actual, ...patch, avisos: { ...actual.avisos, ...(patch.avisos ?? {}) } };
		await orm()
			.insert(userAjustes)
			.values({ userId: me.userId, valores: nuevo as never })
			.onConflictDoUpdate({ target: userAjustes.userId, set: { valores: nuevo as never, updatedAt: sql`now()` } });
		return c.json(nuevo, 200);
	}
});
