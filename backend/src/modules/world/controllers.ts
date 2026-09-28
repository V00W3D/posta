// TYPE: Functional
// ROLE: Endpoints de ciudad, cuenta-terreno y atributos: plots, renombre, bio y perfil visible.
// RESPONSIBILITY: Servir la ciudad pública, renombrar el terreno y los atributos con su visibilidad.
// MAIN OPERATION: plotsHandler lista la ciudad; terrenoHandler renombra; atributosHandlers sirven el set (la ruta la pone routes.ts).

import { and, eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { users } from '../../schema.ts';
import { usuarioDe } from '../auth/guard.ts';
import { handler } from '../../utils/handlers.ts';
import { ciudad, validarBio, validarFotoUrl, validarTerreno } from './service.ts';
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

// GET /usuarios/:username/perfil: público (username, terreno, foto y visibles).
export const perfilPublicoHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		const db = orm();
		const u = await db
			.select({ username: users.username, terrenoNombre: users.terrenoNombre, fotoUrl: users.fotoUrl, bio: users.bio })
			.from(users)
			.where(and(eq(users.username, params.username), eq(users.deleted, false)))
			.limit(1);
		const row = u[0];
		if (!row) throw new HTTPException(404, { message: 'No encontrado' });
		return c.json(
			{
				username: row.username,
				terreno_nombre: row.terrenoNombre ?? row.username,
				foto_url: row.fotoUrl ?? null,
				bio: row.bio ?? null,
				atributos: await atributosPublicos(params.username)
			},
			200
		);
	}
});

const FotoInput = v.object({ foto_url: v.optional(v.unknown(), null) });

// PATCH /cuenta/foto: cambia la foto de perfil (URL http/https; vacía la borra).
export const fotoHandler = handler({
	body: FotoInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const foto = validarFotoUrl(body.foto_url);
		await orm().update(users).set({ fotoUrl: foto }).where(eq(users.id, me.userId));
		return c.json({ foto_url: foto }, 200);
	}
});

// GET /cuenta/foto: foto propia (para precargar el editor).
export const miFotoHandler = handler({
	handler: async (c) => {
		const me = usuarioDe(c);
		const u = await orm().select({ fotoUrl: users.fotoUrl }).from(users).where(eq(users.id, me.userId)).limit(1);
		return c.json({ foto_url: u[0]?.fotoUrl ?? null }, 200);
	}
});

const BioInput = v.object({ bio: v.optional(v.unknown(), null) });

// PATCH /cuenta/bio: cambia la bio propia (máx 160 chars; vacía la borra).
export const bioHandler = handler({
	body: BioInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const bio = validarBio(body.bio);
		await orm().update(users).set({ bio }).where(eq(users.id, me.userId));
		return c.json({ bio }, 200);
	}
});

// GET /cuenta/bio: bio propia (para precargar el editor).
export const miBioHandler = handler({
	handler: async (c) => {
		const me = usuarioDe(c);
		const u = await orm().select({ bio: users.bio }).from(users).where(eq(users.id, me.userId)).limit(1);
		return c.json({ bio: u[0]?.bio ?? null }, 200);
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
