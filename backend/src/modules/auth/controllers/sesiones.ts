// TYPE: Functional
// ROLE: Endpoints GET/DELETE /me/sesiones de auth.
// RESPONSIBILITY: Listar familias session vigentes y cerrar una o todas menos la actual.
// MAIN OPERATION: sesionesHandler agrupa tokens session por family_id; cerrarUna revoca (404 ajena); cerrarOtras conserva la actual.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { clearSessionCookie, usuarioDe } from '../guard.ts';
import { listarSesiones, revocarFamiliaAjena, revocarTodasMenos } from '../services/sesiones.ts';
import { revocarFamilia } from '../services/tokens.ts';
import { handler } from '../../../utils/handlers.ts';

// Lista las familias session vigentes del usuario (la actual marcada).
export const sesionesListarHandler = handler({
	handler: async (c) => {
		const me = usuarioDe(c);
		return c.json(await listarSesiones(me.userId, me.familyId), 200);
	}
});

// Familia en el path: uuid válido o 404 sin oráculo (igual que inexistente).
const FamiliaParam = v.object({ familia: v.pipe(v.string(), v.uuid()) });

// Cierra una familia propia; ajena o inexistente es 404. Si es la actual,
// revoca y limpia la cookie (equivale al logout).
export const sesionCerrarUnaHandler = handler({
	params: FamiliaParam,
	handler: async (c, datos) => {
		const me = usuarioDe(c);
		const esActual = me.familyId === datos.params.familia;
		if (esActual) {
			await revocarFamilia(datos.params.familia);
			c.header('Set-Cookie', clearSessionCookie());
			return c.json({ cerrada: true, actual: true }, 200);
		}
		await revocarFamiliaAjena(datos.params.familia, me.userId);
		return c.json({ cerrada: true, actual: false }, 200);
	}
});

// Cierra todas las familias del usuario menos la actual.
export const sesionesCerrarOtrasHandler = handler({
	handler: async (c) => {
		const me = usuarioDe(c);
		if (!me.familyId) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		const cerradas = await revocarTodasMenos(me.userId, me.familyId);
		return c.json({ cerradas }, 200);
	}
});
