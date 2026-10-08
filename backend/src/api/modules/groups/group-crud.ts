// TYPE: Functional
// ROLE: CRUD de grupos (crear, leer, editar, baja).
// RESPONSIBILITY: Alta y edición de grupos sin nada de HTTP.
// MAIN OPERATION: createGroupRecord, publicGroup, editGroup, deactivateGroup.

import { and, eq, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../db.ts';
import { groupMembers, groups } from '../../../schema/groups.ts';
import { notifications } from '../../../schema/social.ts';
import { isHttpUrl, ACCOUNT_LIMITS, GROUP_LIMITS } from '../../../contracts/index.ts';
import { normalizeGroupVisibility, validateGroupVisibility } from '../../visibility.ts';
import { canActAs } from './group-membership.ts';
import { visibleAttributesByGroup } from './group-attrs.ts';

// MED-01: la foto del grupo acepta URL externa o propia (/media/<uuid>);
// las externas se siguen aceptando para no romper fotos existentes.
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
