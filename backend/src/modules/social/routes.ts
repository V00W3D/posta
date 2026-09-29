// TYPE: Functional
// ROLE: Rutas de vínculos seguir/cercano/bloqueo/silencio: método+path → middlewares+handler.
// RESPONSIBILITY: Declarar seguir/dejar/estado/cercano/bloquear/silenciar y listas con sesión.
// MAIN OPERATION: socialRoutes monta seguir, cercano, bloqueo, silencio y GET /cuenta/bloqueados.

import { Hono } from 'hono';
import { UsernameSchema } from 'posta-shared';
import * as v from 'valibot';
import { handler, paginacion, PaginacionQuery, UuidParam } from '../../utils/handlers.ts';
import { eq, and, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { notificaciones } from '../../schema.ts';
import { contarSinLeer, listarNotifs } from './notificaciones.ts';
import { exigirOrigen, requerirSesion, usuarioDe, usuarioOpcional } from '../auth/guard.ts';
import { limitar } from '../auth/services/limites.ts';
import { bloquear, desbloquear, desilenciar, desvincular, contarRed, estadoDe, listarRed, silenciar, silenciadosDe, silenciadosUsernames, bloqueadosDe, solicitudesRecibidas, vincular, aceptarSolicitud, rechazarSolicitud } from './vinculos.ts';

const UsernameParam = v.object({ username: UsernameSchema });

// POST /usuarios/:username/seguir: idempotente (201 nuevo lo decide el estado previo).
const seguirHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		const antes = await estadoDe(me.userId, params.username);
		const r = await vincular(me.userId, params.username, 'sigue');
		if (r.estado === 'sigue' && antes.estado !== 'sigue') {
			try {
				const { sql } = await import('drizzle-orm');
				const { users } = await import('../../schema.ts');
				const { notificar } = await import('./notificaciones.ts');
				const f = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${params.username})`).limit(1);
				if (f[0]) await notificar({ destinatario: f[0].id, tipo: 'seguidor_nuevo', actor: me.userId, agrupaClave: `seg:${f[0].id}` });
			} catch { /* el vínculo ya quedó; el aviso es secundario */ }
		}
		return c.json(r, antes.estado === 'sigue' || r.estado === 'pendiente' && antes.estado === 'pendiente' ? 200 : 201);
	}
});

// DELETE /usuarios/:username/seguir: idempotente, siempre 204.
const dejarHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		await desvincular(usuarioDe(c).userId, params.username, 'sigue');
		return c.body(null, 204);
	}
});

// GET /usuarios/:username/vinculo: público; con sesión trae el estado propio.
const estadoHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		let origen: string | null = null;
		try {
			origen = (await usuarioOpcional(c))?.userId ?? null;
		} catch {
			origen = null;
		}
		return c.json(await estadoDe(origen, params.username), 200);
	}
});

const cercanoHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		return c.json(await vincular(usuarioDe(c).userId, params.username, 'cercano'), 200);
	}
});

const quitarCercanoHandler = handler({
	params: UsernameParam,
	handler: async (c, { params }) => {
		await desvincular(usuarioDe(c).userId, params.username, 'cercano');
		return c.body(null, 204);
	}
});

export function socialRoutes(): Hono {
	const app = new Hono();
	app.post('/usuarios/:username/seguir', exigirOrigen, requerirSesion, limitar('seguir'), ...seguirHandler);
	app.delete('/usuarios/:username/seguir', exigirOrigen, requerirSesion, ...dejarHandler);
	app.get('/usuarios/:username/vinculo', ...estadoHandler);
	app.post('/usuarios/:username/cercano', exigirOrigen, requerirSesion, limitar('seguir'), ...cercanoHandler);
	app.delete('/usuarios/:username/cercano', exigirOrigen, requerirSesion, ...quitarCercanoHandler);
	app.post('/usuarios/:username/bloquear', exigirOrigen, requerirSesion, ...handler({ params: UsernameParam, handler: async (c, { params }) => { await bloquear(usuarioDe(c).userId, params.username); return c.json({ estado: 'bloqueado' }, 200); } }));
	app.delete('/usuarios/:username/bloquear', exigirOrigen, requerirSesion, ...handler({ params: UsernameParam, handler: async (c, { params }) => { await desbloquear(usuarioDe(c).userId, params.username); return c.body(null, 204); } }));
	app.post('/usuarios/:username/silenciar', exigirOrigen, requerirSesion, ...handler({ params: UsernameParam, handler: async (c, { params }) => { await silenciar(usuarioDe(c).userId, params.username); return c.json({ estado: 'silenciado' }, 200); } }));
	app.delete('/usuarios/:username/silenciar', exigirOrigen, requerirSesion, ...handler({ params: UsernameParam, handler: async (c, { params }) => { await desilenciar(usuarioDe(c).userId, params.username); return c.body(null, 204); } }));
	app.get('/cuenta/bloqueados', requerirSesion, ...handler({ handler: async (c) => c.json(await bloqueadosDe(usuarioDe(c).userId), 200) }));
	// SOC-03: listas paginadas (públicas o solo seguidores según PRIV-01) + solicitudes propias.
	app.get('/usuarios/:username/seguidores', ...handler({ params: UsernameParam, query: PaginacionQuery, handler: async (c, { params, query }) => {
		const { limit, offset } = paginacion(query);
		let visor: string | null = null;
		try {
			visor = (await usuarioOpcional(c))?.userId ?? null;
		} catch {
			visor = null;
		}
		return c.json(await listarRed(params.username, 'seguidores', visor, limit, offset), 200);
	} }));
	app.get('/usuarios/:username/seguidos', ...handler({ params: UsernameParam, query: PaginacionQuery, handler: async (c, { params, query }) => {
		const { limit, offset } = paginacion(query);
		let visor: string | null = null;
		try {
			visor = (await usuarioOpcional(c))?.userId ?? null;
		} catch {
			visor = null;
		}
		return c.json(await listarRed(params.username, 'seguidos', visor, limit, offset), 200);
	} }));
	app.get('/usuarios/:username/contadores', ...handler({ params: UsernameParam, handler: async (c, { params }) => {
		let visor: string | null = null;
		try {
			visor = (await usuarioOpcional(c))?.userId ?? null;
		} catch {
			visor = null;
		}
		return c.json(await contarRed(params.username, visor), 200);
	} }));
	app.get('/solicitudes', requerirSesion, ...handler({ handler: async (c) => c.json({ estado: 'aceptado', pendientes: await solicitudesRecibidas(usuarioDe(c).userId) }, 200) }));
	app.post('/solicitudes/:username/aceptar', exigirOrigen, requerirSesion, ...handler({ params: UsernameParam, handler: async (c, { params }) => { await aceptarSolicitud(usuarioDe(c).userId, params.username); return c.json({ estado: 'sigue' }, 200); } }));
	app.post('/solicitudes/:username/rechazar', exigirOrigen, requerirSesion, ...handler({ params: UsernameParam, handler: async (c, { params }) => { await rechazarSolicitud(usuarioDe(c).userId, params.username); return c.body(null, 204); } }));
	app.get('/cuenta/silenciados', requerirSesion, ...handler({ handler: async (c) => c.json(await silenciadosUsernames(usuarioDe(c).userId), 200) }));
	// SOC-06: lista paginada propia, contador y marcar leídas (ajena → 404).
	app.get('/notificaciones', requerirSesion, ...handler({ query: PaginacionQuery, handler: async (c, { query }) => {
		const { limit, offset } = paginacion(query);
		return c.json(await listarNotifs(usuarioDe(c).userId, limit, offset), 200);
	} }));
	app.get('/notificaciones/contador', requerirSesion, ...handler({ handler: async (c) => c.json({ sin_leer: await contarSinLeer(usuarioDe(c).userId) }, 200) }));
	app.patch('/notificaciones/:id/leida', exigirOrigen, requerirSesion, ...handler({ params: UuidParam, handler: async (c, { params }) => {
		const me = usuarioDe(c).userId;
		const r = await orm().update(notificaciones).set({ leidaAt: sql`now()` }).where(and(eq(notificaciones.id, params.id), eq(notificaciones.userId, me))).returning({ id: notificaciones.id });
		if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
		return c.json({ ok: true }, 200);
	} }));
	app.post('/notificaciones/leer-todas', exigirOrigen, requerirSesion, ...handler({ handler: async (c) => {
		await orm().update(notificaciones).set({ leidaAt: sql`now()` }).where(and(eq(notificaciones.userId, usuarioDe(c).userId), sql`${notificaciones.leidaAt} IS NULL`));
		return c.json({ ok: true }, 200);
	} }));
	return app;
}
