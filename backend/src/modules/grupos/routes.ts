// TYPE: Functional
// ROLE: Endpoints de grupos: alta, lectura pública, edición y baja.
// RESPONSIBILITY: Validar borde HTTP y permisos (dueño o admin edita; solo dueño da de baja).
// MAIN OPERATION: gruposRoutes monta POST /grupos, GET/PATCH/DELETE /grupos/:slug.

import { eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { Hono } from 'hono';
import { orm } from '../../config/pgsql.ts';
import { roles, users } from '../../schema.ts';
import { exigirOrigen, requerirSesion, usuarioDe } from '../auth/guard.ts';
import { handler } from '../../utils/handlers.ts';
import { bajaGrupo, crearGrupo, editarGrupo, grupoIdPorSlug, grupoPublico, puedeEditarGrupo } from './service.ts';

const CrearInput = v.object({ slug: v.string(), nombre: v.string(), bio: v.optional(v.unknown()), foto_url: v.optional(v.unknown()), tipo: v.optional(v.unknown()) });
const SlugParam = v.object({ slug: v.pipe(v.string(), v.minLength(1)) });
const EditarInput = v.object({ nombre: v.optional(v.unknown()), bio: v.optional(v.unknown(), undefined), foto_url: v.optional(v.unknown(), undefined) });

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
		await editarGrupo(gid, body as { nombre?: string; bio?: string | null; foto_url?: string | null });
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

export function gruposRoutes(): Hono {
	const app = new Hono();
	app.post('/grupos', exigirOrigen, requerirSesion, ...crearHandler);
	app.get('/grupos/:slug', ...verHandler);
	app.patch('/grupos/:slug', exigirOrigen, requerirSesion, ...editarHandler);
	app.delete('/grupos/:slug', exigirOrigen, requerirSesion, ...bajaHandler);
	return app;
}
