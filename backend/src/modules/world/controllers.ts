// TYPE: Functional
// ROLE: Endpoints de ciudad y cuenta-terreno: GET /world/plots y PATCH /cuenta/terreno.
// RESPONSIBILITY: Servir la ciudad pública y renombrar el terreno propio.
// MAIN OPERATION: plotsHandler lista la ciudad; terrenoHandler renombra (la ruta la pone routes.ts).

import { eq } from 'drizzle-orm';
import * as v from 'valibot';
import { orm } from '../../config/pgsql.ts';
import { users } from '../../schema.ts';
import { usuarioDe } from '../auth/guard.ts';
import { handler } from '../../utils/handlers.ts';
import { ciudad, validarTerreno } from './service.ts';

// Ciudad pública: [{username, terreno_nombre, plot:{x,y}, n_postas}].
export const plotsHandler = handler({
	handler: async (c) => {
		return c.json(await ciudad(), 200);
	}
});

const TerrenoInput = v.object({
	terreno_nombre: v.pipe(v.string(), v.trim(), v.minLength(3), v.maxLength(30))
});

// Renombra el terreno propio (3–30 chars).
export const terrenoHandler = handler({
	body: TerrenoInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const nombre = validarTerreno(body.terreno_nombre);
		await orm().update(users).set({ terrenoNombre: nombre }).where(eq(users.id, me.userId));
		return c.json({ terreno_nombre: nombre }, 200);
	}
});
