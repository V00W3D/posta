// TYPE: Functional
// ROLE: Group boards: creates, edits, closes and transfers open plots.
// RESPONSIBILITY: Group CRUD, public card, transfer and my groups.
// DEFINES: ver marcadores por bloque.
import { ACCOUNT_LIMITS, GROUP_LIMITS, SlugParam, isHttpUrl } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { groupMembers, groups } from '../../../schema/groups.ts';
import { notifications } from '../../../schema/social.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { normalizeGroupVisibility, validateGroupVisibility } from '../../visibility.ts';
import { visibleAttributesByGroup } from './members.ts';
import { groupContext, isAdmin } from './members.ts';
import { canActAs, transferGroupOwner } from './members.ts';
import { and, eq, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── group-crud.ts:  CRUD de grupos (crear, leer, editar, baja). ──
const groupPhotoOk = (v: string): boolean => {
	return isHttpUrl(v.trim());
}

// Propósito: crear grupo + owner en una transacción; slug duplicado (case-insensitive) es 409.
/**
 * Crea el grupo con su dueño en una transacción.
 * @param userId - Creador, queda como `owner`.
 * @param input - Slug, nombre, bio, foto, tipo y visibilidad inicial.
 * @returns Slug normalizado del grupo creado.
 * @throws HTTPException 400 si los datos son inválidos; 409 si el slug ya existe.
 */
/** Símbolo exportado `createGroupRecord`. */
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

// Propósito: lectura pública del grupo con visibles. PRIV-01 no existe: sin filtro extra.
// Borrado o inexistente es 404 sin oráculo.
/**
 * Lee un grupo vigente con sus atributos visibles.
 * @param slug - Slug del grupo (insensible a mayúsculas).
 * @returns Ficha pública del grupo.
 * @throws HTTPException 404 si no existe o está borrado.
 */
/** Símbolo exportado `publicGroup`. */
export const publicGroup = async (slug: string) => {
	const db = orm();
	const g = await db.select().from(groups).where(and(sql`lower(${groups.slug}) = lower(${slug})`, eq(groups.deleted, false))).limit(1);
	const row = g[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	const vis = await visibleAttributesByGroup([row.id]);
	return { id: row.id, slug: row.slug, nombre: row.name, bio: row.bio ?? null, foto_url: row.photoUrl ?? null, tipo: row.type, visibilidad: row.visibility, atributos: (vis.get(row.id) ?? []).map((a) => ({ clave: a.clave, valor: a.valor })) };
}

// Propósito: decidir si un usuario puede editar (owner o admin del grupo, o admin del sitio).
// Delega en canActAs (GRUP-02): un solo chequeo para editar, gestionar y publicar.
/**
 * Decide si un usuario puede editar el grupo (owner/admin o admin del sitio).
 * @param userId - Usuario a evaluar.
 * @param groupId - Id del grupo.
 * @param siteAdmin - Si es admin del sitio, puede todo.
 * @returns `true` si puede editar.
 */
/** Símbolo exportado `canEditGroup`. */
export const canEditGroup = async (userId: string, groupId: string, siteAdmin: boolean): Promise<boolean> => {
	
	return canActAs(userId, groupId, 'editar', siteAdmin);
}

/**
 * Resuelve el id de un grupo vigente por su slug.
 * @param slug - Slug del grupo (insensible a mayúsculas).
 * @returns Id del grupo o `null` si no existe o está borrado.
 */
/** Símbolo exportado `groupIdBySlug`. */
export const groupIdBySlug = async (slug: string): Promise<string | null> => {
	const g = await orm().select({ id: groups.id }).from(groups).where(and(sql`lower(${groups.slug}) = lower(${slug})`, eq(groups.deleted, false))).limit(1);
	return g[0]?.id ?? null;
}

// Propósito: editar nombre/bio/foto/visibilidad de un grupo vigente. Inexistente o borrado es 404.
/**
 * Edita nombre, bio, foto o visibilidad de un grupo vigente.
 * @param groupId - Id del grupo a editar.
 * @param input - Campos a cambiar (solo los presentes).
 * @throws HTTPException 400 si algún campo es inválido.
 */
/** Símbolo exportado `editGroup`. */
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

// Propósito: baja lógica del grupo: marca deleted. Las posts del grupo se ocultan
// por filtro: vigente() y postDetailById excluyen posts cuyo grupo está borrado (GRUP-03).
/**
 * Da de baja un grupo: lo marca borrado.
 * @param groupId - Id del grupo a dar de baja.
 */
export const deactivateGroup = async (groupId: string): Promise<void> => {
	const db = orm();
	await db.transaction(async (t) => {
		await t.update(groups).set({ deleted: true, deletedAt: sql`now()` }).where(eq(groups.id, groupId));
		// Sin botones muertos: las solicitudes/invitaciones del grupo borrado se purgan
		// (objectId puede ser el slug o el id según el emisor).
		const slugRow = await t.select({ slug: groups.slug }).from(groups).where(eq(groups.id, groupId)).limit(1);
		const slug = slugRow[0]?.slug;
		await t.delete(notifications).where(and(eq(notifications.objectType, 'grupo'), slug ? or(eq(notifications.objectId, groupId), eq(notifications.objectId, slug)) : eq(notifications.objectId, groupId)));
	});
}

/** Roles posibles de un miembro dentro del grupo. */

// ── create-group.ts:  Endpoint POST /groups (creates a group with its own plot). ──
/**
 * The contract removes all doubt: session write (origin + session),
 * idempotent creation, 201 with the slug on success.
 */
export const CreateGroupContract = {
	path: '/grupos',
	method: 'POST',
	summary: 'Create a group with its own plot.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: v.object({ slug: v.string(), nombre: v.string(), bio: v.optional(v.unknown()), foto_url: v.optional(v.unknown()), tipo: v.optional(v.unknown()), visibilidad: v.optional(v.unknown(), undefined) }) }],
	O: v.looseObject({ slug: v.string() }),
	outcomes: { 201: 'Creado', 409: 'Slug en uso' },
	examples: [{ title: 'grupo de intereses', sends: { slug: 'club-de-lectura', nombre: 'Club de lectura' }, answers: { slug: 'club-de-lectura' } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /groups.
 * Mount it with `app.route('/', createGroup)`.
 */
export const createGroup = defineEndpoint(CreateGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await createGroupRecord(ctx.user.userId, ctx.body as { slug: string; nombre: string; bio?: string; foto_url?: string; tipo?: string });
	return { status: 201, body: out };
});

// ── update-group.ts:  Endpoint PATCH /groups/:slug (owner or admin edits). ──
/**
 * The contract removes all doubt: session write (origin + session),
 * slug param plus partial body, 200 with the updated card.
 */
export const UpdateGroupContract = {
	path: '/grupos/:slug',
	method: 'PATCH',
	summary: 'Edit a group (owner or admin).',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ slug: SlugParam }) },
		{ from: 'body', schema: v.object({ nombre: v.optional(v.unknown()), bio: v.optional(v.unknown(), undefined), foto_url: v.optional(v.unknown(), undefined), visibilidad: v.optional(v.unknown(), undefined) }) }
	],
	O: v.looseObject({ slug: v.string() }),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'cambia nombre', sends: { nombre: 'Club de lectura abierto' }, answers: { slug: 'club-de-lectura' } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /groups/:slug.
 * Mount it with `app.route('/', updateGroup)`.
 */
export const updateGroup = defineEndpoint(UpdateGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const slug = String(ctx.params['slug']);
	const groupId = await groupIdBySlug(slug);
	if (!groupId) throw new HTTPException(404, { message: 'No encontrado' });
	if (!(await canEditGroup(ctx.user.userId, groupId, await isAdmin(ctx.user.userId)))) throw new HTTPException(403, { message: 'Sin permiso' });
	await editGroup(groupId, ctx.body as { nombre?: string; bio?: string | null; foto_url?: string | null; visibilidad?: string });
	return publicGroup(slug);
});

// ── delete-group.ts:  Endpoint DELETE /groups/:slug (only the owner closes it). ──
/**
 * The contract removes all doubt: session write (origin + session),
 * only the owner closes (admin cannot), 200 with ok.
 */
export const DeleteGroupContract = {
	path: '/grupos/:slug',
	method: 'DELETE',
	summary: 'Close a group (owner only).',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'baja del dueño', answers: { ok: true } }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /groups/:slug.
 * Mount it with `app.route('/', deleteGroup)`.
 */
export const deleteGroup = defineEndpoint(DeleteGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const groupId = await groupIdBySlug(String(ctx.params['slug']));
	if (!groupId) throw new HTTPException(404, { message: 'No encontrado' });
	// Solo el dueño da de baja (el admin no); editar sí admite admin.
	const m = await orm().select({ rol: groupMembers.role }).from(groupMembers).where(and(eq(groupMembers.groupId, groupId), eq(groupMembers.userId, ctx.user.userId), eq(groupMembers.status, 'activo'))).limit(1);
	if (m[0]?.rol !== 'owner') throw new HTTPException(403, { message: 'Sin permiso' });
	await deactivateGroup(groupId);
	return { ok: true };
});

// ── get-group.ts:  Endpoint GET /groups/:slug (public group card). ──
/**
 * The contract removes all doubt: public read (no guards),
 * slug param, 200 with the card or 404.
 */
export const GetGroupContract = {
	path: '/grupos/:slug',
	method: 'GET',
	summary: 'Read the public card of a group.',
	tags: ['groups'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ slug: SlugParam }) }],
	O: v.looseObject({ slug: v.string() }),
	cache: 'public, max-age=60',
	outcomes: { 200: 'OK' },
	examples: [{ title: 'card pública', answers: { slug: 'club-de-lectura' } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /groups/:slug.
 * Mount it with `app.route('/', getGroup)`.
 */
export const getGroup = defineEndpoint(GetGroupContract, async (ctx) => {
	// Public read: the service throws 404 when the slug does not exist.
	return publicGroup(String(ctx.params['slug']));
});

// ── transfer-group.ts:  Endpoint POST /groups/:slug/transferir (owner hands over). ──
/**
 * The contract removes all doubt: session write (origin + session),
 * only the owner transfers, 200 ok.
 */
export const TransferGroupContract = {
	path: '/grupos/:slug/transferir',
	method: 'POST',
	summary: 'Transfer group ownership.',
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: v.object({ slug: SlugParam }) },
		{ from: 'body', schema: v.object({ username: v.pipe(v.string(), v.minLength(1)) }) }
	],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'transfiere dueño', sends: { username: 'juan' }, answers: { ok: true } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /groups/:slug/transferir.
 * Mount it with `app.route('/', transferGroup)`.
 */
export const transferGroup = defineEndpoint(TransferGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { groupId, own } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
	if (own?.rol !== 'owner') throw new HTTPException(403, { message: 'Sin permiso' });
	await transferGroupOwner(groupId, ctx.user.userId, String(ctx.body['username']).trim());
	return { ok: true };
});

// ── list-my-groups.ts:  Endpoint GET /grupos/mios (mis grupos activos). ──
/**
 * The contract removes all doubt: session read, returns active
 * memberships (slug + nombre + foto) for the group audience picker.
 */
export const ListMyGroupsContract = {
	path: '/grupos/mios',
	method: 'GET',
	summary: 'List my active groups.',
	tags: ['groups'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'mis grupos', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /grupos/mios.
 * Mount it with `app.route('/', listMyGroups)`.
 */
export const listMyGroups = defineEndpoint(ListMyGroupsContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const rows = await orm()
		.select({ slug: groups.slug, nombre: groups.name, foto: groups.photoUrl })
		.from(groupMembers)
		.innerJoin(groups, eq(groups.id, groupMembers.groupId))
		.where(and(eq(groupMembers.userId, ctx.user.userId), eq(groupMembers.status, 'activo'), eq(groups.deleted, false)));
	return rows;
});
