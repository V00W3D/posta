// TYPE: Functional
// ROLE: Endpoints de ciudad, cuenta-terreno y atributos: plots, renombre y perfil visible.
// RESPONSIBILITY: Servir la ciudad pública, renombrar el terreno y los atributos con su visibilidad.
// MAIN OPERATION: plotsHandler lista la ciudad; terrenoHandler renombra; atributosHandlers sirven el set (la ruta la pone routes.ts).

import { eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { users } from '../../schema.ts';
import { usuarioDe } from '../auth/guard.ts';
import { handler } from '../../utils/handlers.ts';
import { ciudad, validarTerreno } from './service.ts';
import {
	atributosPropios,
	atributosPublicos,
	clavesDelMapa,
	reemplazarAtributos,
	validarSet,
	valoresDelMapa
} from './atributos.ts';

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

const UsernameParam = v.object({ username: v.pipe(v.string(), v.minLength(1), v.maxLength(30)) });

const AtributoInput = v.object({
	clave: v.pipe(v.string(), v.minLength(1), v.maxLength(30)),
	valor: v.pipe(v.string(), v.minLength(1), v.maxLength(30)),
	visible: v.optional(v.boolean(), true)
});
const AtributosInput = v.object({ atributos: v.array(AtributoInput) });

// GET /cuenta/atributos: set propio con sesión (todos, incluidos privados).
export const atributosPropiosHandler = handler({
	handler: async (c) => {
		return c.json(await atributosPropios(usuarioDe(c).userId), 200);
	}
});

// PUT /cuenta/atributos: reemplaza el set completo del dueño (máx 20, 1–30 c/u).
export const atributosReemplazoHandler = handler({
	body: AtributosInput,
	handler: async (c, { body }) => {
		const items = validarSet(body.atributos);
		return c.json(await reemplazarAtributos(usuarioDe(c).userId, items), 200);
	}
});

// GET /usuarios/:username/atributos: público, solo visibles.
export const atributosPublicosHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		return c.json(await atributosPublicos(params.username), 200);
	}
});

// GET /mapa/claves: claves distintas con conteo de terrenos que la muestran.
export const mapaClavesHandler = handler({
	handler: async (c) => {
		return c.json(await clavesDelMapa(), 200);
	}
});

// GET /mapa/valores?clave=X: valores con conteo (métricas y chips del filtro).
export const mapaValoresHandler = handler({
	handler: async (c) => {
		const clave = c.req.query('clave') ?? '';
		if (!clave.trim()) throw new HTTPException(400, { message: 'Datos inválidos: clave: requerida' });
		return c.json(await valoresDelMapa(clave), 200);
	}
});
