// TYPE: Functional
// ROLE: Group members: joins, invites, roles and visibility attributes.
// RESPONSIBILITY: Membership context, joins, invites, decisions, roles and attrs.
// DEFINES: ver marcadores por bloque.
import { SlugParam } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { roles, userAttributes, users } from '../../../schema/auth.ts';
import { groupMembers, groups } from '../../../schema/groups.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { isGroupPrivate } from '../../visibility.ts';
import { blockedBetween } from '../social/blocks.ts';
import { groupKey, notify } from '../social/notifications.ts';
import { type Attribute } from '../world/attributes.ts';
import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── group-context.ts:  Shared group permission context for the groups endpoints. ──
/** Admin role of a user (true only for site admins). */
export type GroupContext = {
	groupId: string;
	admin: boolean;
	isManager: boolean;
	own: { rol: string; estado: string } | null;
	visibilidad: string;
};

/** Whether the user is a site admin. */
export const isAdmin = async (userId: string): Promise<boolean> => {
	const f = await orm().select({ rol: roles.name }).from(users).innerJoin(roles, eq(roles.id, users.roleId)).where(eq(users.id, userId)).limit(1);
	return f[0]?.rol === 'admin';
};

/**
 * Permission context of the actor over the live group (404 if missing).
 * Mirrors the old routes helper: vigente id, visibility, admin/isManager flags.
 */
export const groupContext = async (slug: string, userId: string): Promise<GroupContext> => {
	const groupId = await activeGroupId(slug);
	const gv = await orm().select({ visibilidad: groups.visibility }).from(groups).where(eq(groups.id, groupId)).limit(1);
	const visibilidad = (gv[0]?.visibilidad ?? 'publico') as string;
	const admin = await isAdmin(userId);
	const isManager = await canActAs(userId, groupId, 'gestionar', admin);
	const m = await orm().select({ rol: groupMembers.role, estado: groupMembers.status }).from(groupMembers).where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, userId))).limit(1);
	return { groupId, admin, isManager, own: m[0] ?? null, visibilidad };
};

// ── group-membership.ts:  Membresías de grupos (roles y transiciones). ──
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
	if (username && !isManager) throw new HTTPException(403, { message: 'Sin permiso' });
	const f = await rowOf(groupId, uid);
	if (!f) throw new HTTPException(404, { message: 'No encontrado' });
	if (f.status === 'activo') throw new HTTPException(409, { message: 'Ya es miembro' });
	if (!username && f.status !== 'invitado') throw new HTTPException(403, { message: 'Sin permiso' });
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
	if (username && !isManager) throw new HTTPException(403, { message: 'Sin permiso' });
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
	if (rol === 'owner' && !actorIsOwner) throw new HTTPException(403, { message: 'Sin permiso' });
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

// ── make-member-decision.ts:  Fábrica de endpoints POST aceptar/rechazar miembro (C1). ──
type MemberDecisionSpec = {
	path: string;
	summary: string;
	exampleTitle: string;
	decide: (groupId: string, userId: string, username: string | undefined, allowed: boolean) => Promise<unknown>;
};

/** Arma contrato + app de decisión sobre solicitud (spec: ruta, resumen, servicio). */
export const makeMemberDecision = (spec: MemberDecisionSpec): { Contract: Contract; app: ReturnType<typeof defineEndpoint> } => {
	const Contract: Contract = {
		path: spec.path,
		method: 'POST',
		summary: spec.summary,
		tags: ['groups'],
		guards: [enforceOrigin, requireSession],
		I: [
			{ from: 'params', schema: v.object({ slug: SlugParam }) },
			{ from: 'body', schema: v.object({ username: v.optional(v.pipe(v.string(), v.minLength(1))) }) }
		],
		O: v.looseObject({ ok: v.boolean() }),
		outcomes: { 200: 'OK' },
		examples: [{ title: spec.exampleTitle, sends: {}, answers: { ok: true } }]
	};
	const app = defineEndpoint(Contract, async (ctx) => {
		// Session guard ran before: without a caller this line never executes.
		if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		const { groupId, admin, isManager } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
		const username = (ctx.body['username'] as string | undefined)?.trim() || undefined;
		await spec.decide(groupId, ctx.user.userId, username, isManager || admin);
		return { ok: true };
	});
	return { Contract, app };
};

// ── group-attrs.ts:  Atributos visibles por grupo. ──
/** Atributos visibles por grupo (dueño → lista). */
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

// ── invite-member.ts:  Endpoints POST /groups/:slug/invitar + /invitaciones (same invite). ──
const InviteBody = v.object({ username: v.pipe(v.string(), v.minLength(1)) });
const InviteParams = v.object({ slug: SlugParam });

/**
 * The contract removes all doubt: session write (origin + session),
 * only managers invite, 201 with ok (invited gets notified).
 */
export const InviteMemberContract = {
	path: '/grupos/:slug/invitar',
	method: 'POST',
	summary: 'Invite a user to the group.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: InviteParams },
		{ from: 'body', schema: InviteBody }
	],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 201: 'Invitado' },
	examples: [{ title: 'invita gestor', sends: { username: 'juan' }, answers: { ok: true } }]
} satisfies Contract;


/**
 * Shared invite: managers only, then notify the invited user.
 * The endpoint only declares the door; the service owns the rules.
 */
export const runInvite = async (slug: string, actorId: string, rawUsername: string): Promise<{ ok: boolean }> => {
	const { groupId, admin, isManager } = await groupContext(slug, actorId);
	if (!isManager && !admin) throw new HTTPException(403, { message: 'Sin permiso' });
	const username = rawUsername.trim();
	await inviteGroupMember(groupId, username, actorId);
	try {
		const f = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
		if (f[0]) await notify({ destinatario: f[0].id, type: 'invitacion_grupo', actor: actorId, objectType: 'grupo', objectId: slug, agrupaKey: groupKey('invitacion', groupId, f[0].id) });
	} catch { /* la invitación ya quedó */ }
	return { ok: true };
};

/**
 * Ready Hono app answering POST /groups/:slug/invitar.
 * Mount it with `app.route('/', inviteMember)`.
 */
export const inviteMember = defineEndpoint(InviteMemberContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await runInvite(String(ctx.params['slug']), ctx.user.userId, String(ctx.body['username']));
	return { status: 201, body: out };
});

// ── request-join.ts:  Endpoint POST /groups/:slug/solicitar (ask to join). ──
/**
 * The contract removes all doubt: session write (origin + session),
 * slug param, 201 with ok (managers get notified).
 */
export const RequestJoinContract = {
	path: '/grupos/:slug/solicitar',
	method: 'POST',
	summary: 'Ask to join a group.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 201: 'Solicitado', 409: 'Ya miembro' },
	examples: [{ title: 'solicitud', answers: { ok: true } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /groups/:slug/solicitar.
 * Mount it with `app.route('/', requestJoin)`.
 */
export const requestJoin = defineEndpoint(RequestJoinContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const slug = String(ctx.params['slug']);
	const { groupId } = await groupContext(slug, ctx.user.userId);
	await requestGroupEntry(groupId, ctx.user.userId);
	try {
		const g = await orm().select({ slug: groups.slug }).from(groups).where(eq(groups.id, groupId)).limit(1);
		const mgrs = await orm().select({ userId: groupMembers.userId, rol: groupMembers.role }).from(groupMembers).where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.status, 'activo')));
		for (const m of mgrs) {
			if (!['owner', 'admin'].includes(m.rol)) continue;
			await notify({ destinatario: m.userId, type: 'solicitud_grupo', actor: ctx.user.userId, objectType: 'grupo', objectId: g[0]?.slug ?? groupId, agrupaKey: groupKey('solicitud', groupId) });
		}
	} catch { /* la solicitud ya quedó */ }
	return { status: 201, body: { ok: true } };
});

// ── join-group.ts:  Endpoint POST /groups/:slug/miembros (join or request, card alias). ──
/**
 * The contract removes all doubt: session write (origin + session),
 * public groups join at once (200 when already in, 201 new), private ask.
 */
export const JoinGroupContract = {
	path: '/grupos/:slug/miembros',
	method: 'POST',
	summary: 'Join a group (public) or ask (private).',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.looseObject({ ok: v.boolean(), estado: v.string() }),
	outcomes: { 200: 'Ya dentro', 201: 'Dentro o solicitado' },
	examples: [{ title: 'unirse a público', answers: { ok: true, estado: 'activo' } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /groups/:slug/miembros.
 * Mount it with `app.route('/', joinGroup)`.
 */
export const joinGroup = defineEndpoint(JoinGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId, visibilidad } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	const r = await joinGroupMember(groupId, ctx.user.userId, visibilidad);
	return { status: r.already ? 200 : 201, body: { ok: true, estado: r.estado } };
});

// ── accept-member.ts:  Endpoint POST /groups/:slug/aceptar (accept request or invite). ──
const { Contract: AcceptMemberContract, app: acceptMember } = makeMemberDecision({
	path: '/grupos/:slug/aceptar',
	summary: 'Accept a join request or invitation.',
	exampleTitle: 'acepta propia',
	decide: acceptGroupMember
});

export { AcceptMemberContract, acceptMember };

// ── reject-member.ts:  Endpoint POST /groups/:slug/rechazar (reject request or invite). ──
const { Contract: RejectMemberContract, app: rejectMember } = makeMemberDecision({
	path: '/grupos/:slug/rechazar',
	summary: 'Reject a join request or invitation.',
	exampleTitle: 'rechaza propia',
	decide: rejectGroupMember
});

export { RejectMemberContract, rejectMember };

// ── get-membership.ts:  Endpoint GET /groups/:slug/membresia (my membership). ──
/**
 * The contract removes all doubt: session read (session only, no origin),
 * each one reads its own, 200 with the membership (null when none).
 */
export const GetMembershipContract = {
	path: '/grupos/:slug/membresia',
	method: 'GET',
	summary: 'Read my membership in a group.',
	tags: ['groups'],
	guards: [requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.looseObject({ membresia: v.unknown() }),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'soy miembro', answers: { membresia: { rol: 'miembro' } } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /groups/:slug/membresia.
 * Mount it with `app.route('/', getMembership)`.
 */
export const getMembership = defineEndpoint(GetMembershipContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const groupId = await activeGroupId(String(ctx.params['slug']));
	return { membresia: await myMembership(groupId, ctx.user.userId) };
});

// ── list-members.ts:  Endpoint GET /groups/:slug/miembros (managers list members). ──
/**
 * The contract removes all doubt: session read (session only, no origin),
 * only managers list, 200 with the roster.
 */
export const ListMembersContract = {
	path: '/grupos/:slug/miembros',
	method: 'GET',
	summary: 'List the members of a group.',
	tags: ['groups'],
	guards: [requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.array(v.looseObject({ username: v.string() })),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'lista gestores', answers: [{ username: 'juan' }] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /groups/:slug/miembros.
 * Mount it with `app.route('/', listMembers)`.
 */
export const listMembers = defineEndpoint(ListMembersContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId, admin, isManager } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	if (!isManager && !admin) throw new HTTPException(403, { message: 'Sin permiso' });
	return listGroupMembers(groupId);
});

// ── change-role.ts:  Endpoint PATCH /groups/:slug/miembros/:username (managers change role). ──
/**
 * The contract removes all doubt: session write (origin + session),
 * only managers change roles (owner grants owner), 200 ok.
 */
export const ChangeRoleContract = {
	path: '/grupos/:slug/miembros/:username',
	method: 'PATCH',
	summary: 'Change the role of a member.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ slug: SlugParam, username: v.pipe(v.string(), v.minLength(1)) }) },
		{ from: 'body', schema: v.object({ rol: v.picklist(['owner', 'admin', 'miembro']) }) }
	],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'hace admin', sends: { rol: 'admin' }, answers: { ok: true } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /groups/:slug/miembros/:username.
 * Mount it with `app.route('/', changeRole)`.
 */
export const changeRole = defineEndpoint(ChangeRoleContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId, admin, isManager, own } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	if (!isManager && !admin) throw new HTTPException(403, { message: 'Sin permiso' });
	await changeGroupRole(groupId, ctx.user.userId, String(ctx.params['username']), ctx.body['rol'] as 'owner' | 'admin' | 'miembro', own?.rol === 'owner' || admin);
	return { ok: true };
});

// ── remove-member.ts:  Endpoint DELETE /groups/:slug/miembros/:username (managers remove). ──
/**
 * The contract removes all doubt: session write (origin + session),
 * only managers remove, 200 ok.
 */
export const RemoveMemberContract = {
	path: '/grupos/:slug/miembros/:username',
	method: 'DELETE',
	summary: 'Remove a member from the group.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam, username: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'echa gestor', answers: { ok: true } }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /groups/:slug/miembros/:username.
 * Mount it with `app.route('/', removeMember)`.
 */
export const removeMember = defineEndpoint(RemoveMemberContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId, admin, isManager } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	if (!isManager && !admin) throw new HTTPException(403, { message: 'Sin permiso' });
	await removeActiveMember(groupId, String(ctx.params['username']));
	return { ok: true };
});

// ── leave-group.ts:  Endpoint DELETE /groups/:slug/salir (leave the group). ──
/**
 * The contract removes all doubt: session write (origin + session),
 * each one leaves on its own (owner hands over first), 200 ok.
 */
export const LeaveGroupContract = {
	path: '/grupos/:slug/salir',
	method: 'DELETE',
	summary: 'Leave a group.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 409: 'Dueño sin transferir' },
	examples: [{ title: 'sale miembro', answers: { ok: true } }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /groups/:slug/salir.
 * Mount it with `app.route('/', leaveGroup)`.
 */
export const leaveGroup = defineEndpoint(LeaveGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	await leaveGroupMembership(groupId, ctx.user.userId);
	return { ok: true };
});
