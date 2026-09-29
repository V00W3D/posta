// TYPE: Functional
// ROLE: Endpoints de ciudad, cuenta y atributos: plots, bio, foto y perfil visible.
// RESPONSIBILITY: Servir la ciudad pública, la foto y bio propias y los atributos con su visibilidad.
// MAIN OPERATION: plotsHandler lista la ciudad; atributosHandlers sirven el set (la ruta la pone routes.ts).

import { and, eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { chequearAtributosSet, chequearBio, chequearFoto, ErrorCampo, UsernameSchema } from 'posta-shared';
import { orm } from '../../config/pgsql.ts';
import { users } from '../../schema.ts';
import { usuarioDe } from '../auth/guard.ts';
import { handler } from '../../utils/handlers.ts';
import { ciudad } from './service.ts';
import {
	atributosPropios,
	atributosPublicos,
	campo400,
	clavesDelMapa,
	reemplazarAtributos,
	valoresDelMapa
} from './atributos.ts';

// Ciudad pública: [{username, plot:{x,y}, n_postas}].
export const plotsHandler = handler({
	handler: async (c) => {
		return c.json(await ciudad(), 200);
	}
});


const UsernameParam = v.object({ username: UsernameSchema });

const AtributosInput = v.object({ atributos: v.array(v.unknown()) });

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
		let items;
		try {
			items = chequearAtributosSet(body.atributos);
		} catch (e) {
			if (e instanceof ErrorCampo)
				throw new HTTPException(400, { message: `Datos inválidos: ${e.campo}: ${e.message}` });
			throw e;
		}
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

// GET /usuarios/:username/perfil: público (username, foto, bio y visibles).
export const perfilPublicoHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		const db = orm();
		const u = await db
			.select({ username: users.username, fotoUrl: users.fotoUrl, bio: users.bio, tipoCuenta: users.tipoCuenta, vemail: users.vemail, vphone: users.vphone })
			.from(users)
			.where(and(eq(users.username, params.username), eq(users.deleted, false)))
			.limit(1);
		const row = u[0];
		if (!row) throw new HTTPException(404, { message: 'No encontrado' });
		return c.json(
			{
				username: row.username,
				foto_url: row.fotoUrl ?? null,
				bio: row.bio ?? null,
				tipo_cuenta: row.tipoCuenta ?? 'persona',
				email_verificado: row.vemail != null,
				telefono_verificado: row.vphone != null,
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
		let foto: string | null;
		try {
			foto = chequearFoto(body.foto_url);
		} catch (e) {
			campo400(e);
		}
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
		let bio: string | null;
		try {
			bio = chequearBio(body.bio);
		} catch (e) {
			campo400(e);
		}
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

// GET /mapa/claves: claves distintas con conteo de parcelas que la muestran.
export const mapaClavesHandler = handler({
	handler: async (c) => {
		return c.json(await clavesDelMapa(), 200);
	}
});

// GET /mapa/valores?clave=X: valores con conteo (métricas y chips del filtro).
export const mapaValoresHandler = handler({
	query: v.object({ clave: v.pipe(v.string(), v.minLength(1, 'clave: requerida')) }),
	handler: async (c, { query }) => {
		return c.json(await valoresDelMapa(query.clave), 200);
	}
});
