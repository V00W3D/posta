// TYPE: Functional
// ROLE: Endpoints PRIV-05 (rutas canónicas POST/GET /me/exportar): pedir la copia y descargarla.
// RESPONSIBILITY: Validar clave y token de descarga y delegar a datos.ts sin SQL propio.
// MAIN OPERATION: datosPedirHandler pide con contraseña (403/429); datosDescargarHandler sirve el JSON una sola vez (404 ajeno o reusado).

import * as v from 'valibot';
import { handler } from '../../api/validation.ts';
import { usuarioDe } from '../auth/guard.ts';
import { descargarDatos, pedirDatos } from './datos.ts';

const ClaveInput = v.object({ password: v.pipe(v.string(), v.minLength(1)) });
const TokenQuery = v.object({ token: v.pipe(v.string(), v.minLength(1)) });

// Pide la copia con la contraseña actual; devuelve el enlace de 24 h.
// Si falla la clave, 403; si ya pidió hoy, 429 con Retry-After.
export const datosPedirHandler = handler({
	body: ClaveInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const r = await pedirDatos(me.userId, (body as { password: string }).password);
		return c.json({ descarga_url: `/me/datos?token=${r.token}`, expira_en_secs: r.expiraEnSecs }, 200);
	}
});

// Descarga la copia: exige sesión del mismo usuario del enlace.
// Si falla (vencido, usado, ajeno, inexistente), 404 sin oráculo.
export const datosDescargarHandler = handler({
	query: TokenQuery,
	handler: async (c, { query }) => {
		const me = usuarioDe(c);
		const datos = await descargarDatos(me.userId, (query as { token: string }).token);
		c.header('Content-Disposition', 'attachment; filename="mis-datos.json"');
		return c.json(datos, 200);
	}
});

// Descarga por id de enlace (ruta canónica PRIV-05 GET /me/exportar/:id).
// Si falla (vencido, usado, ajeno, inexistente), 404 sin oráculo.
export const datosDescargarPorIdHandler = handler({
	params: v.object({ id: v.pipe(v.string(), v.minLength(1)) }),
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		const datos = await descargarDatos(me.userId, (params as { id: string }).id);
		c.header('Content-Disposition', 'attachment; filename="mis-datos.json"');
		return c.json(datos, 200);
	}
});
