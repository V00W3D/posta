// TYPE: Functional
// ROLE: Membresías de grupos (roles y transiciones).
// RESPONSIBILITY: Permisos canActAs y ciclo join/request/invite/accept/leave/remove/role/transfer.
// MAIN OPERATION: canActAs, joinGroupMember, acceptGroupMember, changeGroupRole.

import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { groupMembers, groups } from '../../../schema/groups.ts';
import { users } from '../../../schema/auth.ts';
import { isGroupPrivate } from '../../visibility.ts';

/** Rol de un miembro dentro del grupo. */
export type GroupRole = 'owner' | 'admin' | 'miembro';

// Propósito: único chequeo de permiso del grupo. El admin del sitio puede todo;
// el miembro activo puede publicar si es owner/admin (GRUP-03 lo usa), y solo
// owner/admin gestiona miembros. Sin fila activa, nada.
/**
 * Único chequeo de permiso del grupo: el admin del sitio puede todo; si no, solo owner/admin activos.
 * @param userId - Usuario a evaluar.
 * @param groupId - Id del grupo.
 * @param action - Acción pretendida (`editar`, `gestionar` o `publicar`).
 * @param siteAdmin - Si es admin del sitio, autoriza sin mirar membresía.
 * @returns `true` si puede actuar.
 */
/** Símbolo exportado `canActAs`. */
export const canActAs = async (
	userId: string,
	groupId: string,
	action: 'editar' | 'gestionar' | 'publicar',
	siteAdmin = false
): Promise<boolean> => {
	if (siteAdmin) return true;
	const m = await orm()
		.select({ rol: groupMembers.role })
		.from(groupMembers)
		.where(
			and(
				eq(groupMembers.groupId, groupId),
				eq(groupMembers.userId, userId),
				eq(groupMembers.status, 'activo')
			)
		)
		.limit(1);
	const rol = m[0]?.rol;
	if (!rol) return false;
	if (action === 'gestionar' || action === 'editar' || action === 'publicar')
		return rol === 'owner' || rol === 'admin';
	return false;
}

// Propósito: exigir grupo vigente o 404 sin oráculo.
/**
 * Exige grupo vigente y devuelve su id.
 * @param slug - Slug del grupo (insensible a mayúsculas).
 * @returns Id del grupo vigente.
 * @throws HTTPException 404 si no existe o está borrado.
 */
/** Símbolo exportado `activeGroupId`. */
export const activeGroupId = async (slug: string): Promise<string> => {
	const g = await orm()
		.select({ id: groups.id })
		.from(groups)
		.where(and(sql`lower(${groups.slug}) = lower(${slug})`, eq(groups.deleted, false)))
		.limit(1);
	if (!g[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return g[0].id;
}

const rowOf = async (groupId: string, userId: string) => {
	const f = await orm()
		.select()
		.from(groupMembers)
		.where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)))
		.limit(1);
	return f[0] ?? null;
}

const countOwners = async (groupId: string): Promise<number> => {
	const r = await orm()
		.select({ n: sql<number>`count(*)` })
		.from(groupMembers)
		.where(
			and(
				eq(groupMembers.groupId, groupId),
				eq(groupMembers.role, 'owner'),
				eq(groupMembers.status, 'activo')
			)
		);
	return Number(r[0]?.n ?? 0);
}

const idByUsername = async (username: string): Promise<string> => {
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
/**
 * Une a un usuario: en grupo público entra directo, en privado queda en solicitud.
 * @param groupId - Id del grupo.
 * @param userId - Usuario que se une.
 * @param visibility - Visibilidad del grupo.
 * @returns Estado resultante y si ya era miembro.
 * @throws HTTPException 409 si ya tiene un vínculo pendiente.
 */
/** Símbolo exportado `joinGroupMember`. */
export const joinGroupMember = async (groupId: string, userId: string, visibility: string): Promise<{ estado: string; already: boolean }> => {
	const f = await rowOf(groupId, userId);
	if (f) {
		if (f.status === 'activo') return { estado: 'activo', already: true };
		throw new HTTPException(409, { message: 'Ya tenés un vínculo con este grupo' });
	}
	const status = isGroupPrivate(visibility) ? 'solicitud' : 'activo';
	await orm().insert(groupMembers).values({ groupId: groupId, userId, role: 'miembro', status });
	return { estado: status, already: false };
}

// Propósito: pedir entrar; crea fila en estado solicitud. Repetir es 409.
// Bloqueo con la gestión (owner/admin) → 404 sin oráculo: nadie enumera groups.
/**
 * Pide entrar a un grupo: crea la fila en estado solicitud.
 * @param groupId - Id del grupo.
 * @param userId - Usuario que solicita.
 * @throws HTTPException 404 si hay bloqueo con la gestión; 409 si ya tiene vínculo.
 */
/** Símbolo exportado `requestGroupEntry`. */
export const requestGroupEntry = async (groupId: string, userId: string): Promise<void> => {
	if (await rowOf(groupId, userId)) throw new HTTPException(409, { message: 'Ya tenés un vínculo con este grupo' });
	const { blockedBetween } = await import('../social/blocks.ts');
	const managers = await orm()
		.select({ userId: groupMembers.userId })
		.from(groupMembers)
		.where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.status, 'activo'), sql`rol IN ('owner','admin')`));
	for (const g of managers) {
		if (await blockedBetween(g.userId, userId)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	await orm().insert(groupMembers).values({ groupId: groupId, userId, role: 'miembro', status: 'solicitud' });
}

// Propósito: un admin/owner invita por username; crea fila en estado invitado. Repetir es 409.
// GRUP-05: bloqueo entre quien invita y el invitado → 404 sin oráculo (EX-02);
// el aviso (notificacion invitacion_grupo) lo envía la ruta tras crear la fila.
/**
 * Invita a un usuario por username: crea la fila en estado invitado.
 * @param groupId - Id del grupo.
 * @param username - Invitado.
 * @param inviterId - Quien invita (para chequear bloqueo).
 * @throws HTTPException 404 si hay bloqueo o el usuario no existe; 409 si ya tiene vínculo.
 */
/** Símbolo exportado `inviteGroupMember`. */
export const inviteGroupMember = async (groupId: string, username: string, inviterId?: string): Promise<void> => {
	const uid = await idByUsername(username);
	if (inviterId && inviterId !== uid) {
		const { blockedBetween } = await import('../social/blocks.ts');
		if (await blockedBetween(inviterId, uid)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	if (await rowOf(groupId, uid)) throw new HTTPException(409, { message: 'Ya tiene un vínculo con este grupo' });
	await orm().insert(groupMembers).values({ groupId: groupId, userId: uid, role: 'miembro', status: 'invitado' });
}

// Propósito: aceptar un vínculo pendiente y activarlo como miembro.
// El admin acepta solicitudes (username) o invitaciones; el invitado acepta la propia (sin username).
/**
 * Acepta un vínculo pendiente y lo activa como miembro.
 * @param groupId - Id del grupo.
 * @param actorId - Quien acepta (el invitado si no hay username).
 * @param username - Solicitud/invitación a aceptar; ausente acepta la propia.
 * @param isManager - Si el actor gestiona el grupo.
 * @throws HTTPException 403/404/409 según permiso, existencia y estado.
 */
/** Símbolo exportado `acceptGroupMember`. */
export const acceptGroupMember = async (groupId: string, actorId: string, username: string | undefined, isManager: boolean): Promise<void> => {
	const uid = username ? await idByUsername(username) : actorId;
	if (username && !isManager) throw new HTTPException(403, { message: 'Prohibido' });
	const f = await rowOf(groupId, uid);
	if (!f) throw new HTTPException(404, { message: 'No encontrado' });
	if (f.status === 'activo') throw new HTTPException(409, { message: 'Ya es miembro' });
	if (!username && f.status !== 'invitado') throw new HTTPException(403, { message: 'Prohibido' });
	if (username && isManager && f.status !== 'solicitud' && f.status !== 'invitado')
		throw new HTTPException(409, { message: 'Ya es miembro' });
	await orm()
		.update(groupMembers)
		.set({ status: 'activo', updatedAt: sql`now()` })
		.where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, uid)));
}

// Propósito: rechazar (borrar) un vínculo pendiente. El admin rechaza cualquiera;
// el aludido rechaza el own. Activo no se rechaza: se quita o se sale.
/**
 * Rechaza (borra) un vínculo pendiente; un activo no se rechaza, se quita o se sale.
 * @param groupId - Id del grupo.
 * @param actorId - Quien rechaza.
 * @param username - Vínculo a rechazar; ausente rechaza el propio.
 * @param isManager - Si el actor gestiona el grupo.
 * @throws HTTPException 403/404/409 según permiso, existencia y estado.
 */
/** Símbolo exportado `rejectGroupMember`. */
export const rejectGroupMember = async (groupId: string, actorId: string, username: string | undefined, isManager: boolean): Promise<void> => {
	const uid = username ? await idByUsername(username) : actorId;
	if (username && !isManager) throw new HTTPException(403, { message: 'Prohibido' });
	const f = await rowOf(groupId, uid);
	if (!f) throw new HTTPException(404, { message: 'No encontrado' });
	if (f.status === 'activo') throw new HTTPException(409, { message: 'Es miembro activo' });
	await orm()
		.delete(groupMembers)
		.where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, uid)));
}

// Propósito: salir del grupo. El último owner activo no puede: transfiere antes (409).
/**
 * Saca al propio usuario del grupo.
 * @param groupId - Id del grupo.
 * @param userId - Usuario que sale.
 * @throws HTTPException 404 si no es miembro activo; 409 si es el único dueño.
 */
/** Símbolo exportado `leaveGroupMembership`. */
export const leaveGroupMembership = async (groupId: string, userId: string): Promise<void> => {
	const f = await rowOf(groupId, userId);
	if (!f || f.status !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	if (f.role === 'owner' && (await countOwners(groupId)) <= 1)
		throw new HTTPException(409, { message: 'Sos el único dueño: transferí antes de salir' });
	await orm()
		.delete(groupMembers)
		.where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId)));
}

// Propósito: quitar a un miembro activo (managers). Al último owner no se lo quita (409).
/**
 * Quita a un miembro activo del grupo.
 * @param groupId - Id del grupo.
 * @param username - Miembro a quitar.
 * @throws HTTPException 404 si no es miembro activo; 409 si es el único dueño.
 */
/** Símbolo exportado `removeActiveMember`. */
export const removeActiveMember = async (groupId: string, username: string): Promise<void> => {
	const uid = await idByUsername(username);
	const f = await rowOf(groupId, uid);
	if (!f || f.status !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	if (f.role === 'owner' && (await countOwners(groupId)) <= 1)
		throw new HTTPException(409, { message: 'No se puede quitar al único dueño' });
	await orm()
		.delete(groupMembers)
		.where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, uid)));
}

// Propósito: cambiar rol de un miembro activo (managers). Dar owner solo lo hace un owner.
/**
 * Cambia el rol de un miembro activo; dar `owner` solo lo hace un owner.
 * @param groupId - Id del grupo.
 * @param actorId - Quien cambia el rol.
 * @param username - Miembro afectado.
 * @param rol - Nuevo rol.
 * @param actorIsOwner - Si el actor es dueño.
 * @throws HTTPException 403/404/409 según permiso, existencia y último dueño.
 */
/** Símbolo exportado `changeGroupRole`. */
export const changeGroupRole = async (groupId: string, actorId: string, username: string, rol: GroupRole, actorIsOwner: boolean): Promise<void> => {
	if (rol === 'owner' && !actorIsOwner) throw new HTTPException(403, { message: 'Prohibido' });
	const uid = await idByUsername(username);
	const f = await rowOf(groupId, uid);
	if (!f || f.status !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	if (f.role === 'owner' && rol !== 'owner' && (await countOwners(groupId)) <= 1)
		throw new HTTPException(409, { message: 'El grupo necesita un dueño' });
	await orm()
		.update(groupMembers)
		.set({ role: rol, updatedAt: sql`now()` })
		.where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, uid)));
}

// Propósito: el dueño pasa la propiedad a un miembro activo y queda admin.
// Si no es el único dueño igual funciona: el actor deja de ser owner.
/**
 * Transfiere la propiedad a un miembro activo; el dueño actual queda admin.
 * @param groupId - Id del grupo.
 * @param actorId - Dueño actual.
 * @param username - Nuevo dueño (miembro activo).
 * @throws HTTPException 404 si no es miembro activo; 409 si ya es el dueño.
 */
/** Símbolo exportado `transferGroupOwner`. */
export const transferGroupOwner = async (groupId: string, actorId: string, username: string): Promise<void> => {
	const uid = await idByUsername(username);
	if (uid === actorId) throw new HTTPException(409, { message: 'Ya sos el dueño' });
	const f = await rowOf(groupId, uid);
	if (!f || f.status !== 'activo') throw new HTTPException(404, { message: 'No encontrado' });
	const db = orm();
	await db.transaction(async (t) => {
		await t
			.update(groupMembers)
			.set({ role: 'owner', updatedAt: sql`now()` })
			.where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, uid)));
		await t
			.update(groupMembers)
			.set({ role: 'admin', updatedAt: sql`now()` })
			.where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, actorId)));
	});
}

// Propósito: listar miembros para los managers; el estado own lo ve cada uno por /mimbresia.
/**
 * Lista los miembros del grupo con rol y estado.
 * @param groupId - Id del grupo.
 * @returns Filas con username, rol y estado.
 */
/** Símbolo exportado `listGroupMembers`. */
export const listGroupMembers = async (groupId: string) => {
	return orm()
		.select({ username: users.username, rol: groupMembers.role, estado: groupMembers.status })
		.from(groupMembers)
		.innerJoin(users, eq(users.id, groupMembers.userId))
		.where(eq(groupMembers.groupId, groupId));
}

// Propósito: estado del vínculo own (o null) para pintar unirse/salir/gestionar.
/**
 * Devuelve el vínculo propio con el grupo (rol y estado) o `null` si no hay.
 * @param groupId - Id del grupo.
 * @param userId - Usuario a consultar.
 * @returns Rol y estado, o `null` sin vínculo.
 */
/** Símbolo exportado `myMembership`. */
export const myMembership = async (groupId: string, userId: string) => {
	const f = await rowOf(groupId, userId);
	return f ? { rol: f.role, estado: f.status } : null;
}

// Propósito: misma tabla que usuarios (PERF-03) con owner_tipo='grupo'; sin tablas paralelas.
/**
 * Atributos visibles de varios grupos, agrupados por grupo.
 * @param groupIds - Ids de los grupos a consultar.
 * @returns Mapa de id de grupo a sus atributos visibles.
 */
/** Símbolo exportado `visibleAttributesByGroup`. */
