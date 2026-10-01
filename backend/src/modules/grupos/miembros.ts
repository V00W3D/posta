// TYPE: Functional
// ROLE: Membresías del grupo: solicitar, invitar, aceptar, salir y roles.
// RESPONSIBILITY: Un solo chequeo de permiso (puedeActuarComo) y las transiciones de estado/rol.
// MAIN OPERATION: puedeActuarComo decide; solicitar/invitar/aceptar/rechazar/salir/transferir mutan filas.

import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../config/pgsql.ts';
import { grupoMiembros, grupos, users } from '../../schema.ts';
import { grupoEsPrivado } from '../privacidad/visibilidad.ts';

export type RolGrupo = 'owner' | 'admin' | 'miembro';
export type EstadoMiembro = 'activo' | 'invitado' | 'solicitud';

// Propósito: único chequeo de permiso del grupo. El admin del sitio puede todo;
// el miembro activo puede publicar si es owner/admin (GRUP-03 lo usa), y solo
// owner/admin gestiona miembros. Sin fila activa, nada.
// SOC-02 no existe: no hay tabla de bloqueos; cuando exista, acá se rechaza
// solicitar/invitar de bloqueados. TODO(SOC-02): filtrar bloqueados acá.
// SOC-06 no existe: sin notificaciones; el cambio de estado se lee por API. TODO(SOC-06): notificar.
export async function puedeActuarComo(
	userId: string,
	grupoId: string,
	accion: 'editar' | 'gestionar' | 'publicar',
	esAdmin = false
): Promise<boolean> {
	if (esAdmin) return true;
	const m = await orm()
		.select({ rol: grupoMiembros.rol })
		.from(grupoMiembros)
		.where(
			and(
				eq(grupoMiembros.grupoId, grupoId),
				eq(grupoMiembros.userId, userId),
				eq(grupoMiembros.estado, 'activo')
			)
		)
		.limit(1);
	const rol = m[0]?.rol;
	if (!rol) return false;
	if (accion === 'gestionar' || accion === 'editar' || accion === 'publicar')
		return rol === 'owner' || rol === 'admin';
	return false;
}

// Propósito: exigir grupo vigente o 404 sin oráculo.
export async function grupoVigenteId(slug: string): Promise<string> {
	const g = await orm()
		.select({ id: grupos.id })
		.from(grupos)
		.where(and(sql`lower(${grupos.slug}) = lower(${slug})`, eq(grupos.deleted, false)))
		.limit(1);
	if (!g[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return g[0].id;
}

async function filaDe(grupoId: string, userId: string) {
	const f = await orm()
		.select()
		.from(grupoMiembros)
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, userId)))
		.limit(1);
	return f[0] ?? null;
}

async function contarOwners(grupoId: string): Promise<number> {
	const r = await orm()
		.select({ n: sql<number>`count(*)` })
		.from(grupoMiembros)
		.where(
			and(
				eq(grupoMiembros.grupoId, grupoId),
				eq(grupoMiembros.rol, 'owner'),
				eq(grupoMiembros.estado, 'activo')
			)
		);
	return Number(r[0]?.n ?? 0);
}

async function idPorUsername(username: string): Promise<string> {
	const u = await orm()
		.select({ id: users.id })
		.from(users)
		.where(and(sql`lower(${users.username}) = lower(${username})`, eq(users.deleted, false)))
		.limit(1);
	if (!u[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return u[0].id;
}

// Propósito: pedir entrar; crea fila en estado solicitud. Repetir es 409.
// GRUP-04: unirse según visibilidad — público entra directo (activo),
// privado queda en solicitud. Miembro activo que repite: 200 idempotente ('ya').
export async function unirseGrupo(grupoId: string, userId: string, visibilidad: string): Promise<{ estado: string; ya: boolean }> {
	const f = await filaDe(grupoId, userId);
	if (f) {
		if (f.estado === 'activo') return { estado: 'activo', ya: true };
		throw new HTTPException(409, { message: 'Ya tenés un vínculo con este grupo' });
	}
	const estado = grupoEsPrivado(visibilidad) ? 'solicitud' : 'activo';
	await orm().insert(grupoMiembros).values({ grupoId, userId, rol: 'miembro', estado });
	return { estado, ya: false };
}

// Propósito: pedir entrar; crea fila en estado solicitud. Repetir es 409.
export async function solicitarEntrar(grupoId: string, userId: string): Promise<void> {
	if (await filaDe(grupoId, userId)) throw new HTTPException(409, { message: 'Ya tenés un vínculo con este grupo' });
	await orm().insert(grupoMiembros).values({ grupoId, userId, rol: 'miembro', estado: 'solicitud' });
}

// Propósito: un admin/owner invita por username; crea fila en estado invitado. Repetir es 409.
// GRUP-05: bloqueo entre quien invita y el invitado → 404 sin oráculo (EX-02);
// el aviso (notificacion invitacion_grupo) lo envía la ruta tras crear la fila.
export async function invitarMiembro(grupoId: string, username: string, inviterId?: string): Promise<void> {
	const uid = await idPorUsername(username);
	if (inviterId && inviterId !== uid) {
		const { bloqueadoEntre } = await import('../social/vinculos.ts');
		if (await bloqueadoEntre(inviterId, uid)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	if (await filaDe(grupoId, uid)) throw new HTTPException(409, { message: 'Ya tiene un vínculo con este grupo' });
	await orm().insert(grupoMiembros).values({ grupoId, userId: uid, rol: 'miembro', estado: 'invitado' });
}

// Propósito: aceptar un vínculo pendiente y activarlo como miembro.
// El admin acepta solicitudes (username) o invitaciones; el invitado acepta la propia (sin username).
export async function aceptarMiembro(grupoId: string, actorId: string, username: string | undefined, esGestor: boolean): Promise<void> {
	const uid = username ? await idPorUsername(username) : actorId;
	if (username && !esGestor) throw new HTTPException(403, { message: 'Prohibido' });
	const f = await filaDe(grupoId, uid);
	if (!f) throw new HTTPException(404, { message: 'No encontrado' });
	if (f.estado === 'activo') throw new HTTPException(409, { message: 'Ya es miembro' });
	if (!username && f.estado !== 'invitado') throw new HTTPException(403, { message: 'Prohibido' });
	if (username && esGestor && f.estado !== 'solicitud' && f.estado !== 'invitado')
		throw new HTTPException(409, { message: 'Ya es miembro' });
	await orm()
		.update(grupoMiembros)
		.set({ estado: 'activo', updatedAt: sql`now()` })
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, uid)));
}

// Propósito: rechazar (borrar) un vínculo pendiente. El admin rechaza cualquiera;
// el aludido rechaza el propio. Activo no se rechaza: se quita o se sale.
export async function rechazarMiembro(grupoId: string, actorId: string, username: string | undefined, esGestor: boolean): Promise<void> {
	const uid = username ? await idPorUsername(username) : actorId;
	if (username && !esGestor) throw new HTTPException(403, { message: 'Prohibido' });
	const f = await filaDe(grupoId, uid);
	if (!f) throw new HTTPException(404, { message: 'No encontrado' });
	if (f.estado === 'activo') throw new HTTPException(409, { message: 'Es miembro activo' });
	await orm()
		.delete(grupoMiembros)
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, uid)));
}

// Propósito: salir del grupo. El último owner activo no puede: transfiere antes (409).
export async function salirGrupo(grupoId: string, userId: string): Promise<void> {
	const f = await filaDe(grupoId, userId);
	if (!f || f.estado !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	if (f.rol === 'owner' && (await contarOwners(grupoId)) <= 1)
		throw new HTTPException(409, { message: 'Sos el único dueño: transferí antes de salir' });
	await orm()
		.delete(grupoMiembros)
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, userId)));
}

// Propósito: quitar a un miembro activo (gestores). Al último owner no se lo quita (409).
export async function quitarMiembro(grupoId: string, username: string): Promise<void> {
	const uid = await idPorUsername(username);
	const f = await filaDe(grupoId, uid);
	if (!f || f.estado !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	if (f.rol === 'owner' && (await contarOwners(grupoId)) <= 1)
		throw new HTTPException(409, { message: 'No se puede quitar al único dueño' });
	await orm()
		.delete(grupoMiembros)
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, uid)));
}

// Propósito: cambiar rol de un miembro activo (gestores). Dar owner solo lo hace un owner.
export async function cambiarRol(grupoId: string, actorId: string, username: string, rol: RolGrupo, actorEsOwner: boolean): Promise<void> {
	if (rol === 'owner' && !actorEsOwner) throw new HTTPException(403, { message: 'Prohibido' });
	const uid = await idPorUsername(username);
	const f = await filaDe(grupoId, uid);
	if (!f || f.estado !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	if (f.rol === 'owner' && rol !== 'owner' && (await contarOwners(grupoId)) <= 1)
		throw new HTTPException(409, { message: 'El grupo necesita un dueño' });
	await orm()
		.update(grupoMiembros)
		.set({ rol, updatedAt: sql`now()` })
		.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, uid)));
}

// Propósito: el dueño pasa la propiedad a un miembro activo y queda admin.
// Si no es el único dueño igual funciona: el actor deja de ser owner.
export async function transferirGrupo(grupoId: string, actorId: string, username: string): Promise<void> {
	const uid = await idPorUsername(username);
	if (uid === actorId) throw new HTTPException(409, { message: 'Ya sos el dueño' });
	const f = await filaDe(grupoId, uid);
	if (!f || f.estado !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	const db = orm();
	await db.transaction(async (t) => {
		await t
			.update(grupoMiembros)
			.set({ rol: 'owner', updatedAt: sql`now()` })
			.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, uid)));
		await t
			.update(grupoMiembros)
			.set({ rol: 'admin', updatedAt: sql`now()` })
			.where(and(eq(grupoMiembros.grupoId, grupoId), eq(grupoMiembros.userId, actorId)));
	});
}

// Propósito: listar miembros para los gestores; el estado propio lo ve cada uno por /mimbresia.
export async function listarMiembros(grupoId: string) {
	return orm()
		.select({ username: users.username, rol: grupoMiembros.rol, estado: grupoMiembros.estado })
		.from(grupoMiembros)
		.innerJoin(users, eq(users.id, grupoMiembros.userId))
		.where(eq(grupoMiembros.grupoId, grupoId));
}

// Propósito: estado del vínculo propio (o null) para pintar unirse/salir/gestionar.
export async function miMembresia(grupoId: string, userId: string) {
	const f = await filaDe(grupoId, userId);
	return f ? { rol: f.rol, estado: f.estado } : null;
}
