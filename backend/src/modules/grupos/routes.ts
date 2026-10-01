// TYPE: Functional
// ROLE: Endpoints de grupos: alta, lectura pública, edición, baja y membresías.
// RESPONSIBILITY: Validar borde HTTP y permisos (dueño o admin edita; solo dueño da de baja;
// gestores administran miembros; cada uno ve y mueve lo propio).
// MAIN OPERATION: gruposRoutes monta POST /grupos, GET/PATCH/DELETE /grupos/:slug y
// las rutas de membresía (solicitar/invitar+invitaciones/aceptar/rechazar/salir/miembros/transferir/membresia).

import { eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { Hono } from 'hono';
import { orm } from '../../config/pgsql.ts';
import { roles, users } from '../../schema.ts';
import { exigirOrigen, requerirSesion, usuarioDe } from '../auth/guard.ts';
import { handler } from '../../utils/handlers.ts';
import { bajaGrupo, crearGrupo, editarGrupo, grupoIdPorSlug, grupoPublico, puedeEditarGrupo } from './service.ts';
import {
	aceptarMiembro,
	cambiarRol,
	grupoVigenteId,
	invitarMiembro,
	listarMiembros,
	miMembresia,
	puedeActuarComo,
	quitarMiembro,
	rechazarMiembro,
	salirGrupo,
	solicitarEntrar,
	transferirGrupo,
	unirseGrupo
} from './miembros.ts';

const CrearInput = v.object({ slug: v.string(), nombre: v.string(), bio: v.optional(v.unknown()), foto_url: v.optional(v.unknown()), tipo: v.optional(v.unknown()), visibilidad: v.optional(v.unknown(), undefined) });
const SlugParam = v.object({ slug: v.pipe(v.string(), v.minLength(1)) });
const EditarInput = v.object({ nombre: v.optional(v.unknown()), bio: v.optional(v.unknown(), undefined), foto_url: v.optional(v.unknown(), undefined), visibilidad: v.optional(v.unknown(), undefined) });

async function esAdmin(userId: string): Promise<boolean> {
	const f = await orm().select({ rol: roles.name }).from(users).innerJoin(roles, eq(roles.id, users.roleId)).where(eq(users.id, userId)).limit(1);
	return f[0]?.rol === 'admin';
}

const crearHandler = handler({
	body: CrearInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		return c.json(await crearGrupo(me.userId, body as { slug: string; nombre: string; bio?: string; foto_url?: string; tipo?: string }), 201);
	}
});

const verHandler = handler({
	params: SlugParam,
	handler: async (c, { params }) => c.json(await grupoPublico(params.slug), 200)
});

const editarHandler = handler({
	params: SlugParam,
	body: EditarInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		const gid = await grupoIdPorSlug(params.slug);
		if (!gid) throw new HTTPException(404, { message: 'No encontrado' });
		if (!(await puedeEditarGrupo(me.userId, gid, await esAdmin(me.userId)))) throw new HTTPException(403, { message: 'Prohibido' });
		await editarGrupo(gid, body as { nombre?: string; bio?: string | null; foto_url?: string | null; visibilidad?: string });
		return c.json(await grupoPublico(params.slug), 200);
	}
});

const bajaHandler = handler({
	params: SlugParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		const gid = await grupoIdPorSlug(params.slug);
		if (!gid) throw new HTTPException(404, { message: 'No encontrado' });
		// Solo el dueño da de baja (el admin no); editar sí admite admin.
		const { grupoMiembros } = await import('../../schema.ts');
		const { and, eq: eq2 } = await import('drizzle-orm');
		const m = await orm().select({ rol: grupoMiembros.rol }).from(grupoMiembros).where(and(eq2(grupoMiembros.grupoId, gid), eq2(grupoMiembros.userId, me.userId), eq2(grupoMiembros.estado, 'activo'))).limit(1);
		if (m[0]?.rol !== 'owner') throw new HTTPException(403, { message: 'Prohibido' });
		await bajaGrupo(gid);
		return c.json({ ok: true }, 200);
	}
});

const UsernameInput = v.object({ username: v.pipe(v.string(), v.minLength(1)) });
const UsernameOpcional = v.object({ username: v.optional(v.pipe(v.string(), v.minLength(1))) });
const RolInput = v.object({ rol: v.picklist(['owner', 'admin', 'miembro']) });

// Contexto de permiso del actor sobre el grupo vigente (404 si no existe).
async function contextoGrupo(slug: string, userId: string) {
	const gid = await grupoVigenteId(slug);
	const { grupos } = await import('../../schema.ts');
	const { eq: eq3 } = await import('drizzle-orm');
	const gv = await orm().select({ visibilidad: grupos.visibilidad }).from(grupos).where(eq3(grupos.id, gid)).limit(1);
	const visibilidad = (gv[0]?.visibilidad ?? 'publico') as string;
	const admin = await esAdmin(userId);
	const gestor = await puedeActuarComo(userId, gid, 'gestionar', admin);
	const { grupoMiembros } = await import('../../schema.ts');
	const { and, eq: eq2 } = await import('drizzle-orm');
	const m = await orm().select({ rol: grupoMiembros.rol, estado: grupoMiembros.estado }).from(grupoMiembros).where(and(eq2(grupoMiembros.grupoId, gid), eq2(grupoMiembros.userId, userId))).limit(1);
	return { gid, admin, gestor, propio: m[0] ?? null, visibilidad };
}

const solicitarHandler = handler({
	params: SlugParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		const { gid } = await contextoGrupo(params.slug, me.userId);
		await solicitarEntrar(gid, me.userId);
		try {
			const { grupoMiembros } = await import('../../schema.ts');
			const { and, eq: eq2 } = await import('drizzle-orm');
			const { notificar } = await import('../social/notificaciones.ts');
			const { grupos } = await import('../../schema.ts');
			const g = await orm().select({ slug: grupos.slug }).from(grupos).where(eq2(grupos.id, gid)).limit(1);
			const gest = await orm().select({ userId: grupoMiembros.userId, rol: grupoMiembros.rol }).from(grupoMiembros).where(and(eq2(grupoMiembros.grupoId, gid), eq2(grupoMiembros.estado, 'activo')));
			for (const m of gest) {
				if (!['owner', 'admin'].includes(m.rol)) continue;
				await notificar({ destinatario: m.userId, tipo: 'solicitud_grupo', actor: me.userId, objetoTipo: 'grupo', objetoId: g[0]?.slug ?? gid, agrupaClave: `solicitud:${gid}` });
			}
		} catch { /* la solicitud ya quedó */ }
		return c.json({ ok: true }, 201);
	}
});

// GRUP-04: alias de la ruta de la card (POST /grupos/:slug/miembros = unirse).
const unirseAliasHandler = handler({
	params: SlugParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		const { gid, visibilidad } = await contextoGrupo(params.slug, me.userId);
		const r = await unirseGrupo(gid, me.userId, visibilidad);
		return c.json({ ok: true, estado: r.estado }, r.ya ? 200 : 201);
	}
});

const invitarHandler = handler({
	params: SlugParam,
	body: UsernameInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		const { gid, admin, gestor } = await contextoGrupo(params.slug, me.userId);
		if (!gestor && !admin) throw new HTTPException(403, { message: 'Prohibido' });
		await invitarMiembro(gid, (body as { username: string }).username.trim(), me.userId);
		try {
			const { sql } = await import('drizzle-orm');
			const { notificar } = await import('../social/notificaciones.ts');
			const uname = (body as { username: string }).username.trim();
			const f = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${uname})`).limit(1);
			if (f[0]) await notificar({ destinatario: f[0].id, tipo: 'invitacion_grupo', actor: me.userId, objetoTipo: 'grupo', objetoId: params.slug, agrupaClave: `invitacion:${gid}:${f[0].id}` });
		} catch { /* la invitación ya quedó */ }
		return c.json({ ok: true }, 201);
	}
});

const aceptarHandler = handler({
	params: SlugParam,
	body: UsernameOpcional,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		const { gid, admin, gestor } = await contextoGrupo(params.slug, me.userId);
		const username = (body as { username?: string })?.username?.trim() || undefined;
		await aceptarMiembro(gid, me.userId, username, gestor || admin);
		return c.json({ ok: true }, 200);
	}
});

const rechazarHandler = handler({
	params: SlugParam,
	body: UsernameOpcional,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		const { gid, admin, gestor } = await contextoGrupo(params.slug, me.userId);
		const username = (body as { username?: string })?.username?.trim() || undefined;
		await rechazarMiembro(gid, me.userId, username, gestor || admin);
		return c.json({ ok: true }, 200);
	}
});

const salirHandler = handler({
	params: SlugParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		const { gid } = await contextoGrupo(params.slug, me.userId);
		await salirGrupo(gid, me.userId);
		return c.json({ ok: true }, 200);
	}
});

const quitarHandler = handler({
	params: v.object({ slug: v.pipe(v.string(), v.minLength(1)), username: v.pipe(v.string(), v.minLength(1)) }),
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		const { gid, admin, gestor } = await contextoGrupo(params.slug, me.userId);
		if (!gestor && !admin) throw new HTTPException(403, { message: 'Prohibido' });
		await quitarMiembro(gid, params.username);
		return c.json({ ok: true }, 200);
	}
});

const rolHandler = handler({
	params: v.object({ slug: v.pipe(v.string(), v.minLength(1)), username: v.pipe(v.string(), v.minLength(1)) }),
	body: RolInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		const { gid, admin, gestor, propio } = await contextoGrupo(params.slug, me.userId);
		if (!gestor && !admin) throw new HTTPException(403, { message: 'Prohibido' });
		await cambiarRol(gid, me.userId, params.username, (body as { rol: 'owner' | 'admin' | 'miembro' }).rol, propio?.rol === 'owner' || admin);
		return c.json({ ok: true }, 200);
	}
});

const transferirHandler = handler({
	params: SlugParam,
	body: UsernameInput,
	handler: async (c, { params, body }) => {
		const me = usuarioDe(c);
		const { gid, propio } = await contextoGrupo(params.slug, me.userId);
		if (propio?.rol !== 'owner') throw new HTTPException(403, { message: 'Prohibido' });
		await transferirGrupo(gid, me.userId, (body as { username: string }).username.trim());
		return c.json({ ok: true }, 200);
	}
});

const miembrosHandler = handler({
	params: SlugParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		const { gid, admin, gestor } = await contextoGrupo(params.slug, me.userId);
		if (!gestor && !admin) throw new HTTPException(403, { message: 'Prohibido' });
		return c.json(await listarMiembros(gid), 200);
	}
});

const membresiaHandler = handler({
	params: SlugParam,
	handler: async (c, { params }) => {
		const me = usuarioDe(c);
		const gid = await grupoVigenteId(params.slug);
		return c.json({ membresia: await miMembresia(gid, me.userId) }, 200);
	}
});

export function gruposRoutes(): Hono {
	const app = new Hono();
	app.post('/grupos', exigirOrigen, requerirSesion, ...crearHandler);
	app.get('/grupos/:slug', ...verHandler);
	app.patch('/grupos/:slug', exigirOrigen, requerirSesion, ...editarHandler);
	app.delete('/grupos/:slug', exigirOrigen, requerirSesion, ...bajaHandler);
	app.post('/grupos/:slug/solicitar', exigirOrigen, requerirSesion, ...solicitarHandler);
	app.post('/grupos/:slug/miembros', exigirOrigen, requerirSesion, ...unirseAliasHandler);
	app.post('/grupos/:slug/invitar', exigirOrigen, requerirSesion, ...invitarHandler);
	app.post('/grupos/:slug/invitaciones', exigirOrigen, requerirSesion, ...invitarHandler);
	app.post('/grupos/:slug/aceptar', exigirOrigen, requerirSesion, ...aceptarHandler);
	app.post('/grupos/:slug/rechazar', exigirOrigen, requerirSesion, ...rechazarHandler);
	app.delete('/grupos/:slug/salir', exigirOrigen, requerirSesion, ...salirHandler);
	app.delete('/grupos/:slug/miembros/:username', exigirOrigen, requerirSesion, ...quitarHandler);
	app.patch('/grupos/:slug/miembros/:username', exigirOrigen, requerirSesion, ...rolHandler);
	app.post('/grupos/:slug/transferir', exigirOrigen, requerirSesion, ...transferirHandler);
	app.get('/grupos/:slug/miembros', requerirSesion, ...miembrosHandler);
	app.get('/grupos/:slug/membresia', requerirSesion, ...membresiaHandler);
	return app;
}
