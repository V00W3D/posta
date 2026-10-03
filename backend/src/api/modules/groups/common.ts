// TYPE: Functional
// ROLE: Lógica compartida de groups: CRUD con parcela y membresías con permisos.
// RESPONSIBILITY: Crear/leer/editar/dar de baja groups y gestionar membresías y visibles.
// MAIN OPERATION: createGroupRecord/publicGroup/editGroup/deactivateGroup + canActAs y transiciones.

import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { groupMembers, groups, plots, userAttributes, users } from '../../../schema.ts';
import { isHttpUrl, ACCOUNT_LIMITS, GROUP_LIMITS } from 'posta-shared';
import { isGroupPrivate, normalizeGroupVisibility, validateGroupVisibility } from '../../visibility.ts';
import { assignPlot, releasePlot } from '../world/common.ts';
import type { Attribute } from '../world/common.ts';

// MED-01: la foto del grupo acepta URL externa o propia (/media/<uuid>);
// las externas se siguen aceptando para no romper fotos existentes.
const groupPhotoOk = (v: string): boolean => {
	return isHttpUrl(v.trim());
}

// Propósito: crear grupo + owner + parcela en una transacción; slug duplicado (case-insensitive) es 409.
// Si falla el insert, no queda grupo sin parcela ni parcela sin grupo.
export const createGroupRecord = async (userId: string, input: { slug: string; nombre: string; bio?: string | null; foto_url?: string | null; tipo?: string; visibilidad?: string }): Promise<{ slug: string }> => {
	const slug = input.slug.trim().toLowerCase();
	// Interior del slug: el total es 3–30 con primer y último alfanuméricos.
	const interiorMin = GROUP_LIMITS.slug.min - 2;
	const interiorMax = GROUP_LIMITS.slug.max - 2;
	if (!new RegExp(`^[a-z0-9][a-z0-9_-]{${interiorMin},${interiorMax}}[a-z0-9]$`).test(slug)) throw new HTTPException(400, { message: 'Datos inválidos: slug: 3 a 30, minúsculas, números, - y _' });
	const name = (input.nombre ?? '').trim();
	if (!name || name.length > GROUP_LIMITS.nombre.max) throw new HTTPException(400, { message: 'Datos inválidos: nombre: 1 a 80 caracteres' });
	if (input.bio != null && input.bio.length > ACCOUNT_LIMITS.bio.max) throw new HTTPException(400, { message: 'Datos inválidos: bio: hasta 280 caracteres' });
	if (input.foto_url != null && input.foto_url !== '' && !groupPhotoOk(input.foto_url)) throw new HTTPException(400, { message: 'Datos inválidos: foto_url: URL http/https o propia hasta 500' });
	// UI-24: visibilidad inicial (por defecto publico; inválida es 400).
	
	if (input.visibilidad !== undefined) {
		try {
			validateGroupVisibility(input.visibilidad);
		} catch {
			throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: publico o privado' });
		}
	}
	const db = orm();
	try {
		await db.transaction(async (t) => {
			const ins = await t.insert(groups).values({ slug, name, bio: input.bio?.trim() ? input.bio.trim() : null, photoUrl: input.foto_url?.trim() ? input.foto_url.trim() : null, type: (input.tipo ?? 'comunidad').trim() || 'comunidad', visibility: normalizeGroupVisibility(input.visibilidad), createdBy: userId }).returning({ id: groups.id });
			const groupId = ins[0]!.id;
			await t.insert(groupMembers).values({ groupId: groupId, userId, role: 'owner', status: 'activo' });
			await assignPlot(t, groupId, 'grupo');
		});
	} catch (e) {
		const code = (e as { code?: string })?.code ?? (e as { cause?: { code?: string } })?.cause?.code;
		if (code === '23505') {
			// GRUP-01: 409 con sugerencia de slug libre (base + dígitos), como AUTH-01.
			let sugerencia = `${slug}${Math.floor(100 + Math.random() * 900)}`;
			for (let i = 0; i < 5; i++) {
				const libre = await db.select({ id: groups.id }).from(groups).where(sql`lower(${groups.slug}) = lower(${sugerencia})`).limit(1);
				if (!libre[0]) break;
				sugerencia = `${slug}${Math.floor(1000 + Math.random() * 9000)}`;
			}
			throw new HTTPException(409, { message: 'El slug ya existe', cause: { sugerencia } });
		}
		throw e;
	}
	return { slug };
}

// Propósito: lectura pública del grupo con visibles y parcela. PRIV-01 no existe: sin filtro extra.
// Borrado o inexistente es 404 sin oráculo.
export const publicGroup = async (slug: string) => {
	const db = orm();
	const g = await db.select().from(groups).where(and(sql`lower(${groups.slug}) = lower(${slug})`, eq(groups.deleted, false))).limit(1);
	const row = g[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	const vis = await visibleAttributesByGroup([row.id]);
	const par = await db.select({ x: plots.x, y: plots.y }).from(plots).where(and(eq(plots.occupantType, 'grupo'), eq(plots.occupantId, row.id), eq(plots.status, 'ocupada'))).limit(1);
	return { id: row.id, slug: row.slug, nombre: row.name, bio: row.bio ?? null, foto_url: row.photoUrl ?? null, tipo: row.type, visibilidad: row.visibility, plot: par[0] ? { x: par[0].x, y: par[0].y } : null, atributos: (vis.get(row.id) ?? []).map((a) => ({ clave: a.clave, valor: a.valor })) };
}

// Propósito: decidir si un usuario puede editar (owner o admin del grupo, o admin del sitio).
// Delega en canActAs (GRUP-02): un solo chequeo para editar, gestionar y publicar.
export const canEditGroup = async (userId: string, groupId: string, siteAdmin: boolean): Promise<boolean> => {
	
	return canActAs(userId, groupId, 'editar', siteAdmin);
}

export const groupIdBySlug = async (slug: string): Promise<string | null> => {
	const g = await orm().select({ id: groups.id }).from(groups).where(and(sql`lower(${groups.slug}) = lower(${slug})`, eq(groups.deleted, false))).limit(1);
	return g[0]?.id ?? null;
}

// Propósito: editar nombre/bio/foto/visibilidad de un grupo vigente. Inexistente o borrado es 404.
export const editGroup = async (groupId: string, input: { nombre?: string; bio?: string | null; foto_url?: string | null; visibilidad?: string }): Promise<void> => {
	const set: Record<string, unknown> = { updatedAt: sql`now()` };
	if (input.nombre !== undefined) { const n = input.nombre.trim(); if (!n || n.length > GROUP_LIMITS.nombre.max) throw new HTTPException(400, { message: 'Datos inválidos: nombre: 1 a 80 caracteres' }); set['name'] = n; }
	if (input.bio !== undefined) { if (input.bio != null && input.bio.length > ACCOUNT_LIMITS.bio.max) throw new HTTPException(400, { message: 'Datos inválidos: bio: hasta 280 caracteres' }); set['bio'] = input.bio?.trim() ? input.bio.trim() : null; }
	if (input.foto_url !== undefined) { if (input.foto_url != null && input.foto_url !== '' && !groupPhotoOk(input.foto_url)) throw new HTTPException(400, { message: 'Datos inválidos: foto_url: URL http/https o propia hasta 500' }); set['photoUrl'] = input.foto_url?.trim() ? input.foto_url.trim() : null; }
	if (input.visibilidad !== undefined) {
		
		try {
			set['visibility'] = validateGroupVisibility(input.visibilidad);
		} catch {
			throw new HTTPException(400, { message: 'Datos inválidos: visibilidad: publico o privado' });
		}
	}
	await orm().update(groups).set(set).where(and(eq(groups.id, groupId), eq(groups.deleted, false)));
}

// Propósito: baja lógica del grupo: marca deleted y reserva la parcela (liberarParcela la
// pasa a 'reservada', no la borra). Las posts del grupo se ocultan por filtro: vigente() y
// postDetailById excluyen posts cuyo grupo está borrado (GRUP-03).
export const deactivateGroup = async (groupId: string): Promise<void> => {
	const db = orm();
	await db.transaction(async (t) => {
		await t.update(groups).set({ deleted: true, deletedAt: sql`now()` }).where(eq(groups.id, groupId));
		await releasePlot(t, groupId, 'grupo');
	});
}

export type GroupRole = 'owner' | 'admin' | 'miembro';
export type MemberStatus = 'activo' | 'invitado' | 'solicitud';

// Propósito: único chequeo de permiso del grupo. El admin del sitio puede todo;
// el miembro activo puede publicar si es owner/admin (GRUP-03 lo usa), y solo
// owner/admin gestiona miembros. Sin fila activa, nada.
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
export const requestGroupEntry = async (groupId: string, userId: string): Promise<void> => {
	if (await rowOf(groupId, userId)) throw new HTTPException(409, { message: 'Ya tenés un vínculo con este grupo' });
	const { blockedBetween } = await import('../social/common.ts');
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
export const inviteGroupMember = async (groupId: string, username: string, inviterId?: string): Promise<void> => {
	const uid = await idByUsername(username);
	if (inviterId && inviterId !== uid) {
		const { blockedBetween } = await import('../social/common.ts');
		if (await blockedBetween(inviterId, uid)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	if (await rowOf(groupId, uid)) throw new HTTPException(409, { message: 'Ya tiene un vínculo con este grupo' });
	await orm().insert(groupMembers).values({ groupId: groupId, userId: uid, role: 'miembro', status: 'invitado' });
}

// Propósito: aceptar un vínculo pendiente y activarlo como miembro.
// El admin acepta solicitudes (username) o invitaciones; el invitado acepta la propia (sin username).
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
export const listGroupMembers = async (groupId: string) => {
	return orm()
		.select({ username: users.username, rol: groupMembers.role, estado: groupMembers.status })
		.from(groupMembers)
		.innerJoin(users, eq(users.id, groupMembers.userId))
		.where(eq(groupMembers.groupId, groupId));
}

// Propósito: estado del vínculo own (o null) para pintar unirse/salir/gestionar.
export const myMembership = async (groupId: string, userId: string) => {
	const f = await rowOf(groupId, userId);
	return f ? { rol: f.role, estado: f.status } : null;
}

// Propósito: misma tabla que usuarios (PERF-03) con owner_tipo='grupo'; sin tablas paralelas.
export const visibleAttributesByGroup = async (groupIds: string[]): Promise<Map<string, Attribute[]>> => {
	const byOwner = new Map<string, Attribute[]>();
	if (groupIds.length === 0) return byOwner;
	const rows = await orm()
		.select({ ownerId: userAttributes.ownerId, clave: userAttributes.key, valor: userAttributes.value })
		.from(userAttributes)
		.where(and(eq(userAttributes.ownerType, 'grupo'), eq(userAttributes.visible, true), sql`${userAttributes.ownerId} IN (${sql.join(groupIds.map((id) => sql`${id}::uuid`), sql`, `)})`))
		.orderBy(userAttributes.key);
	for (const f of rows) {
		if (!f.ownerId) continue;
		const l = byOwner.get(f.ownerId) ?? [];
		l.push({ clave: f.clave, valor: f.valor, visible: true });
		byOwner.set(f.ownerId, l);
	}
	return byOwner;
}
