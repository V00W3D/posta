// TYPE: Functional
// ROLE: Rutas de vínculos seguir/cercano/bloqueo/silencio: método+path → middlewares+handler.
// RESPONSIBILITY: Declarar seguir/dejar/estado/cercano/bloquear/silenciar y listas con sesión.
// MAIN OPERATION: socialRoutes monta seguir, cercano, bloqueo, silencio y GET /cuenta/bloqueados.

import { Hono } from 'hono';
import { UsernameSchema } from 'posta-shared';
import * as v from 'valibot';
import { handler, paginacion, paginado, PaginacionQuery, UuidParam } from '../../api/validation.ts';
import { eq, and, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { notificaciones } from '../../schema.ts';
import { contarSinLeer, listarNotifs } from './notificaciones.ts';
import { exigirOrigen, requerirSesion, usuarioDe, usuarioOpcional } from '../auth/guard.ts';
import { limitar } from '../auth/services/limites.ts';
import { bloquear, desbloquear, desilenciar, desvincular, contarRed, estadoDe, listarRed, silenciar, silenciadosDe, silenciadosUsernames, bloqueadosDe, solicitudesRecibidas, vincular, aceptarSolicitud, rechazarSolicitud } from './vinculos.ts';
import { listaBandeja, listarChat, enviarDirecto, editarDirecto, borrarDirecto, marcarLeido, estadoConversacion, aceptarSolicitudConv, rechazarSolicitudConv } from './directos.ts';
import { CrearMensajeInput } from 'posta-shared';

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
	app.put('/me/cercanos/:username', exigirOrigen, requerirSesion, limitar('seguir'), ...cercanoHandler); // SOC-04: canónica de la card.
	app.delete('/me/cercanos/:username', exigirOrigen, requerirSesion, ...quitarCercanoHandler); // SOC-04: canónica de la card.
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
		const filas = await listarRed(params.username, 'seguidores', visor, limit, offset);
		const cont = await contarRed(params.username, visor);
		paginado(c, cont.seguidores, limit, offset);
		return c.json(filas, 200);
	} }));
	app.get('/usuarios/:username/seguidos', ...handler({ params: UsernameParam, query: PaginacionQuery, handler: async (c, { params, query }) => {
		const { limit, offset } = paginacion(query);
		let visor: string | null = null;
		try {
			visor = (await usuarioOpcional(c))?.userId ?? null;
		} catch {
			visor = null;
		}
		const filas = await listarRed(params.username, 'seguidos', visor, limit, offset);
		const cont = await contarRed(params.username, visor);
		paginado(c, cont.seguidos, limit, offset);
		return c.json(filas, 200);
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
	app.get('/me/solicitudes', requerirSesion, ...handler({ handler: async (c) => c.json({ estado: 'aceptado', pendientes: await solicitudesRecibidas(usuarioDe(c).userId) }, 200) })); // SOC-03: canónica de la card (alias de compat: /solicitudes).
	app.post('/solicitudes/:username/aceptar', exigirOrigen, requerirSesion, ...handler({ params: UsernameParam, handler: async (c, { params }) => { await aceptarSolicitud(usuarioDe(c).userId, params.username); return c.json({ estado: 'sigue' }, 200); } }));
	app.post('/solicitudes/:username/rechazar', exigirOrigen, requerirSesion, ...handler({ params: UsernameParam, handler: async (c, { params }) => { await rechazarSolicitud(usuarioDe(c).userId, params.username); return c.body(null, 204); } }));
	app.post('/me/solicitudes/:username/aceptar', exigirOrigen, requerirSesion, ...handler({ params: UsernameParam, handler: async (c, { params }) => { await aceptarSolicitud(usuarioDe(c).userId, params.username); return c.json({ estado: 'sigue' }, 200); } })); // SOC-03: canónica (:id = username solicitante; una pendiente por par).
	app.post('/me/solicitudes/:username/rechazar', exigirOrigen, requerirSesion, ...handler({ params: UsernameParam, handler: async (c, { params }) => { await rechazarSolicitud(usuarioDe(c).userId, params.username); return c.body(null, 204); } })); // SOC-03: canónica (alias: /solicitudes/:username/rechazar).
	app.get('/cuenta/silenciados', requerirSesion, ...handler({ handler: async (c) => c.json(await silenciadosUsernames(usuarioDe(c).userId), 200) }));
	// SOC-06: lista paginada propia, contador y marcar leídas (ajena → 404).
	app.get('/notificaciones', requerirSesion, ...handler({ query: PaginacionQuery, handler: async (c, { query }) => {
		const { limit, offset } = paginacion(query);
		const me = usuarioDe(c).userId;
		const filas = await listarNotifs(me, limit, offset);
		const { orm } = await import('../../config/pgsql.ts');
		const { notificaciones: nt } = await import('../../schema.ts');
		const { eq: eqq, count: countq } = await import('drizzle-orm');
		const t = await orm().select({ n: countq() }).from(nt).where(eqq(nt.userId, me));
		paginado(c, Number(t[0]?.n ?? filas.length), limit, offset);
		return c.json(filas, 200);
	} }));
	app.get('/notificaciones/contador', requerirSesion, ...handler({ handler: async (c) => c.json({ sin_leer: await contarSinLeer(usuarioDe(c).userId) }, 200) }));
	app.patch('/notificaciones/:id/leida', exigirOrigen, requerirSesion, ...handler({ params: UuidParam, handler: async (c, { params }) => {
		const me = usuarioDe(c).userId;
		const r = await orm().update(notificaciones).set({ leidaAt: sql`now()` }).where(and(eq(notificaciones.id, params.id), eq(notificaciones.userId, me))).returning({ id: notificaciones.id });
		if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
		return c.json({ ok: true }, 200);
	} }));
	app.post('/notificaciones/:id/leida', exigirOrigen, requerirSesion, ...handler({ params: UuidParam, handler: async (c, { params }) => {
		const me = usuarioDe(c).userId;
		const r = await orm().update(notificaciones).set({ leidaAt: sql`now()` }).where(and(eq(notificaciones.id, params.id), eq(notificaciones.userId, me))).returning({ id: notificaciones.id });
		if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
		return c.json({ ok: true }, 200);
	} })); // SOC-14: canónica de la card (alias de compat: PATCH /notificaciones/:id/leida).
	app.post('/notificaciones/leer-todas', exigirOrigen, requerirSesion, ...handler({ handler: async (c) => {
		await orm().update(notificaciones).set({ leidaAt: sql`now()` }).where(and(eq(notificaciones.userId, usuarioDe(c).userId), sql`${notificaciones.leidaAt} IS NULL`));
		return c.json({ ok: true }, 200);
	} }));
	app.post('/notificaciones/leidas', exigirOrigen, requerirSesion, ...handler({ handler: async (c) => {
		await orm().update(notificaciones).set({ leidaAt: sql`now()` }).where(and(eq(notificaciones.userId, usuarioDe(c).userId), sql`${notificaciones.leidaAt} IS NULL`));
		return c.json({ ok: true }, 200);
	} })); // SOC-14: canónica de la card (alias de compat: POST /notificaciones/leer-todas).
	// SOC-05: directos. Bandeja con no leídos (cursor por fecha `antes`),
	// chat paginado, envío desde el perfil, editar 15min/borrar propios
	// (ajeno 404), marcar leído, silenciar y ocultar de la bandeja.
	const ConvParam = v.object({ id: v.pipe(v.string(), v.uuid()) });
	const AntesQuery = v.object({ antes: v.optional(v.string()), limit: v.optional(v.pipe(v.string(), v.transform(Number))) });
	app.get('/mensajes', requerirSesion, ...handler({ query: AntesQuery, handler: async (c, { query }) => {
		const q = query as { antes?: string; limit?: number };
		return c.json(await listaBandeja(usuarioDe(c).userId, Number(q.limit) || 20, q.antes ?? null), 200);
	} }));
	app.get('/mensajes/directos/:id', requerirSesion, ...handler({ params: ConvParam, query: AntesQuery, handler: async (c, { params, query }) => {
		const q = query as { antes?: string; limit?: number };
		return c.json(await listarChat(usuarioDe(c).userId, params.id, Number(q.limit) || 50, q.antes ?? null), 200);
	} }));
	app.post('/mensajes/directos/:username', exigirOrigen, requerirSesion, limitar('mensaje'), ...handler({ params: UsernameParam, body: CrearMensajeInput, handler: async (c, { params, body }) => {
		return c.json(await enviarDirecto(usuarioDe(c).userId, params.username, (body as { cuerpo: string }).cuerpo), 201);
	} }));
	// SOC-10: canónica de la card (alias de compat: /mensajes/directos/:username).
	const EnviarDirectoBody = v.object({ destinatario: v.pipe(v.string(), v.minLength(1)), cuerpo: v.pipe(v.string(), v.minLength(1)) });
	app.post('/mensajes', exigirOrigen, requerirSesion, limitar('mensaje'), ...handler({ body: EnviarDirectoBody, handler: async (c, { body }) => {
		const b = body as { destinatario: string; cuerpo: string };
		return c.json(await enviarDirecto(usuarioDe(c).userId, b.destinatario, b.cuerpo), 201);
	} }));
	app.patch('/mensajes/:id', exigirOrigen, requerirSesion, ...handler({ params: UuidParam, body: CrearMensajeInput, handler: async (c, { params, body }) => {
		return c.json(await editarDirecto(usuarioDe(c).userId, params.id, (body as { cuerpo: string }).cuerpo), 200);
	} }));
	app.delete('/mensajes/:id', exigirOrigen, requerirSesion, ...handler({ params: UuidParam, handler: async (c, { params }) => {
		await borrarDirecto(usuarioDe(c).userId, params.id);
		return c.body(null, 204);
	} }));
	app.post('/mensajes/directos/:id/leido', exigirOrigen, requerirSesion, ...handler({ params: ConvParam, handler: async (c, { params }) => {
		await marcarLeido(usuarioDe(c).userId, params.id);
		return c.json({ ok: true }, 200);
	} }));
	app.patch('/mensajes/directos/:id/estado', exigirOrigen, requerirSesion, ...handler({ params: ConvParam, body: v.object({ silenciada: v.optional(v.boolean()), oculta: v.optional(v.boolean()) }), handler: async (c, { params, body }) => {
		await estadoConversacion(usuarioDe(c).userId, params.id, body as { silenciada?: boolean; oculta?: boolean });
		return c.json({ ok: true }, 200);
	} }));
	// SOC-12: aceptar/rechazar la solicitud de mensaje (rutas de la card).
	const SolicitudParam = v.object({ conversacion: v.pipe(v.string(), v.uuid()) });
	app.post('/mensajes/:conversacion/aceptar', exigirOrigen, requerirSesion, ...handler({ params: SolicitudParam, handler: async (c, { params }) => {
		await aceptarSolicitudConv(usuarioDe(c).userId, params.conversacion);
		return c.json({ ok: true }, 200);
	} }));
	app.post('/mensajes/:conversacion/rechazar', exigirOrigen, requerirSesion, ...handler({ params: SolicitudParam, handler: async (c, { params }) => {
		await rechazarSolicitudConv(usuarioDe(c).userId, params.conversacion);
		return c.body(null, 204);
	} }));
	return app;
}
