// TYPE: Functional
// ROLE: Single visibility predicate for posts, profiles and groups (PRIV-01).
// RESPONSIBILITY: Decide what each viewer sees with one SQL fragment and one unit check.
// MAIN OPERATION: visiblePara builds the WHERE; puedeVer decides over a loaded resource.

/** Viewer identity: id plus optional role (admin bypasses everything). */
export type Viewer = { id: string; rol?: string } | null;

/** Extracts the viewer id (null when anonymous). */
const viewerId = (v: Viewer | string | null): string | null => {
	if (!v) return null;
	return typeof v === 'string' ? v : (v.id ?? null);
};

/** True when the viewer carries the admin role. */
const isAdmin = (v: Viewer | string | null): boolean => {
	if (!v || typeof v === 'string') return false;
	return v.rol === 'admin';
};

// Propósito: ninguna consulta escribe condiciones de visibilidad por su
// cuenta; todas usan visiblePara (listados) o puedeVer (detalle).
// Si falla, lo invisible se responde 404 igual que lo inexistente (sin oráculo).
// Niveles posta: publica|seguidores|cercanos|grupo|personalizada|solo_yo. Perfil: publico|
// seguidores|privado. Grupo: publico|privado. Autor y admin siempre ven.
// PRIV-02 no existe: default de posta nueva = publica (comentario, no ajuste).

import { sql, type SQL } from 'drizzle-orm';

// Fragmento SQL para listados sobre posts + autor (users) + grupo.
// Uso: .where(and(vigente(), visiblePara(visor))) — no comparar visibilidad fuera de acá.
/**
 * Fragmento SQL de visibilidad para listados (lo invisible no sale).
 * @param viewer Visor (id, objeto o null anónimo). @returns Fragmento SQL para el WHERE.
 */
export const visibleTo = (viewer: Viewer | string | null): SQL => {
	const id = viewerId(viewer);
	if (!id || isAdmin(viewer)) {
		if (isAdmin(viewer)) return sql`TRUE`;
		// Anónimo: solo posts publicas de perfiles no privados y groups no privados.
		return sql`("postas"."visibilidad" = 'publica' AND COALESCE("users"."visibilidad",'publico') = 'publico' AND ("postas"."grupo_id" IS NULL OR COALESCE("grupos"."visibilidad",'publico') = 'publico'))`;
	}
	const v = sql`${id}::uuid`;
	return sql`(
		"postas"."author_id" = ${v}
		OR "postas"."visibilidad" = 'publica' AND COALESCE("users"."visibilidad",'publico') = 'publico' AND ("postas"."grupo_id" IS NULL OR COALESCE("grupos"."visibilidad",'publico') = 'publico')
		OR "postas"."visibilidad" = 'solo_yo' AND "postas"."author_id" = ${v}
		OR "postas"."visibilidad" = 'seguidores' AND EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = 'sigue' AND "vinculos"."estado" = 'aceptado')
		OR "postas"."visibilidad" = 'cercanos' AND EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = 'cercano')
		OR "postas"."visibilidad" = 'grupo' AND "postas"."grupo_id" IS NOT NULL AND EXISTS (SELECT 1 FROM "grupo_miembros" WHERE "grupo_miembros"."grupo_id" = "postas"."grupo_id" AND "grupo_miembros"."user_id" = ${v} AND "grupo_miembros"."estado" = 'activo')
		OR "postas"."visibilidad" = 'personalizada' AND EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = 'sigue' AND "vinculos"."estado" = 'aceptado') AND NOT EXISTS (SELECT 1 FROM "post_ocultos" WHERE "post_ocultos"."post_id" = "postas"."id" AND "post_ocultos"."user_id" = ${v})
		OR "postas"."visibilidad" = 'amigos' AND EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = 'amistad' AND "vinculos"."estado" = 'aceptado')
		OR "postas"."visibilidad" = 'mejores' AND EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = 'mejor' AND "vinculos"."estado" = 'aceptado')
		OR "postas"."visibilidad" = 'pareja' AND EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = 'pareja' AND "vinculos"."estado" = 'aceptado')
	)`;
}

// Chequeo unitario para un recurso ya cargado (detalle, perfil, notificación).
// recurso: { authorId, visibilidad, grupoId?, autorVisibilidad?, grupoVisibilidad?, esMiembro?, postId? }
// WIRE: los campos del recurso (visibilidad, grupoId, autorVisibilidad,
// grupoVisibilidad, esMiembro) y Viewer.rol replican columnas/contrato; se mantienen.
/**
 * Chequeo unitario para un recurso ya cargado (detalle, perfil, notificación).
 * @param viewer Visor (id, objeto o null anónimo). @param resource Recurso con autor y niveles de visibilidad. @returns True si puede verlo.
 */
export const canSee = async (
	viewer: Viewer | string | null,
	resource: {
		authorId: string;
		visibilidad: string;
		grupoId?: string | null;
		autorVisibilidad?: string | null;
		grupoVisibilidad?: string | null;
		esMiembro?: boolean;
		postId?: string | null;
	}
): Promise<boolean> => {
	const id = viewerId(viewer);
	if (isAdmin(viewer)) return true;
	if (id && id === resource.authorId) return true;
	const visibilidad = resource.visibilidad ?? 'publica';
	if (visibilidad === 'solo_yo') return false;
	if (visibilidad === 'grupo') {
		if (!resource.grupoId) return false;
		if (resource.esMiembro === true) return true;
		if (resource.esMiembro === false) return false;
		if (!id) return false;
		const { orm } = await import('../db.ts');
		const { groupMembers } = await import('../schema/groups.ts');
		const { and, eq } = await import('drizzle-orm');
		const rows = await orm()
			.select({ id: groupMembers.id })
			.from(groupMembers)
			.where(and(eq(groupMembers.groupId, resource.grupoId), eq(groupMembers.userId, id), eq(groupMembers.status, 'activo')))
			.limit(1);
		return Boolean(rows[0]);
	}
	if (visibilidad === 'publica') {
		if ((resource.autorVisibilidad ?? 'publico') === 'privado' && (!id || id !== resource.authorId)) {
			// Perfil privado oculta hasta lo público salvo seguidores.
			if (!id) return false;
			return await isFollower(id, resource.authorId);
		}
		if (resource.grupoId && (resource.grupoVisibilidad ?? 'publico') === 'privado') {
			if (!id) return false;
			const { orm } = await import('../db.ts');
			const { groupMembers } = await import('../schema/groups.ts');
			const { and, eq } = await import('drizzle-orm');
			const rows = await orm()
				.select({ id: groupMembers.id })
				.from(groupMembers)
				.where(and(eq(groupMembers.groupId, resource.grupoId), eq(groupMembers.userId, id), eq(groupMembers.status, 'activo')))
				.limit(1);
			return Boolean(rows[0]);
		}
		return true;
	}
	if (!id) return false;
	if (visibilidad === 'personalizada') {
		if (!(await isFollower(id, resource.authorId))) return false;
		if (!resource.postId) return true;
		const { orm } = await import('../db.ts');
		const { postOcultos } = await import('../schema/posts.ts');
		const { and, eq } = await import('drizzle-orm');
		const rows = await orm()
			.select({ postId: postOcultos.postId })
			.from(postOcultos)
			.where(and(eq(postOcultos.postId, resource.postId), eq(postOcultos.userId, id)))
			.limit(1);
		return !rows[0];
	}
	if (visibilidad === 'seguidores') return await isFollower(id, resource.authorId);
	if (visibilidad === 'cercanos') return await isClose(id, resource.authorId);
	if (visibilidad === 'amigos') return await isBond(id, resource.authorId, 'amistad');
	if (visibilidad === 'mejores') return await isBond(id, resource.authorId, 'mejor');
	if (visibilidad === 'pareja') return await isBond(id, resource.authorId, 'pareja');
	return false;
}

/**
 * Dice si el visor sigue al autor (vínculo sigue aceptado).
 * @param viewerId Id del visor. @param authorId Id del autor. @returns True si lo sigue (o es él mismo).
 */
export const isFollower = async (viewerId: string, authorId: string): Promise<boolean> => {
	if (viewerId === authorId) return true;
	const { orm } = await import('../db.ts');
	const { links } = await import('../schema/social.ts');
	const { and, eq } = await import('drizzle-orm');
	const rows = await orm()
		.select({ id: links.id })
		.from(links)
		.where(and(eq(links.originId, viewerId), eq(links.destinationId, authorId), eq(links.type, 'sigue'), eq(links.status, 'aceptado')))
		.limit(1);
	return Boolean(rows[0]);
}

/**
 * Dice si el visor tiene un lazo aceptado hacia el autor (amistad, mejor o pareja).
 * @param viewerId Id del visor. @param authorId Id del autor. @param bond Lazo (amistad, mejor o pareja). @returns True si el lazo está aceptado (o es él mismo).
 */
export const isBond = async (viewerId: string, authorId: string, bond: 'amistad' | 'mejor' | 'pareja'): Promise<boolean> => {
	if (viewerId === authorId) return true;
	const { orm } = await import('../db.ts');
	const { links } = await import('../schema/social.ts');
	const { and, eq } = await import('drizzle-orm');
	const rows = await orm()
		.select({ id: links.id })
		.from(links)
		.where(and(eq(links.originId, viewerId), eq(links.destinationId, authorId), eq(links.type, bond), eq(links.status, 'aceptado')))
		.limit(1);
	return Boolean(rows[0]);
}

/**
 * Dice si el visor es cercano del autor (vínculo cercano).
 * @param viewerId Id del visor. @param authorId Id del autor. @returns True si es cercano (o él mismo).
 */
export const isClose = async (viewerId: string, authorId: string): Promise<boolean> => {
	if (viewerId === authorId) return true;
	const { orm } = await import('../db.ts');
	const { links } = await import('../schema/social.ts');
	const { and, eq } = await import('drizzle-orm');
	const rows = await orm()
		.select({ id: links.id })
		.from(links)
		.where(and(eq(links.originId, viewerId), eq(links.destinationId, authorId), eq(links.type, 'cercano')))
		.limit(1);
	return Boolean(rows[0]);
}

// Grupo privado: solo el nivel 'privado' pide solicitud al unirse; el resto
// entra directo. Centraliza la comparación para que ningún módulo decida
// por nivel de grupo por su cuenta (PRIV-02).
/**
 * Dice si el grupo es privado (solo 'privado' pide solicitud al unirse).
 * @param visibility Visibilidad del grupo. @returns True si es privado.
 */
export const isGroupPrivate = (visibility: string | null | undefined): boolean => {
	return (visibility ?? 'publico') === 'privado';
}

// Normaliza la visibilidad de grupo a 'publico'|'privado' (default publico).
// Usar al crear/editar grupo en vez de comparar el nivel a mano (PRIV-02).
/**
 * Normaliza la visibilidad de grupo a 'publico'|'privado' (default publico).
 * @param visibility Valor crudo. @returns Visibilidad normalizada.
 */
export const normalizeGroupVisibility = (visibility: unknown): 'publico' | 'privado' => {
	return visibility === 'privado' ? 'privado' : 'publico';
}

// Valida la visibilidad de grupo: solo 'publico'|'privado', resto es Error
// (el llamador lo convierte a 400 con campo). Usar en vez de comparar a mano.
/**
 * Valida la visibilidad de grupo: solo 'publico'|'privado'.
 * @param visibility Valor crudo. @returns Visibilidad válida. @throws Error si no es válida.
 */
export const validateGroupVisibility = (visibility: unknown): 'publico' | 'privado' => {
	if (visibility !== 'publico' && visibility !== 'privado') throw new Error('visibilidad: publico o privado');
	return visibility;
}

// Posta pública: solo 'publica' muestra título en la tarjeta de compartir
// (POST-22) y es visible sin sesión. Centraliza la comparación (PRIV-02).
/**
 * Dice si la posta es pública (muestra título al compartir, visible sin sesión).
 * @param visibility Visibilidad de la posta. @returns True si es publica.
 */
export const isPublicPost = (visibility: string | null | undefined): boolean => {
	return (visibility ?? 'publica') === 'publica';
}

// Posta de grupo: el nivel 'grupo' exige publicar con grupo_id presente.
// Centraliza la comparación para validar al crear/editar (PRIV-03).
/**
 * Dice si la posta es de grupo (nivel 'grupo' exige grupo_id presente).
 * @param visibility Visibilidad de la posta. @returns True si es de grupo.
 */
export const isGroupPost = (visibility: string | null | undefined): boolean => {
	return visibility === 'grupo';
}

// Perfil visible: publico siempre; seguidores solo seguidores/autor/admin; privado solo autor/admin.
/**
 * Dice si el perfil es visible para el visor según su nivel.
 * @param viewer Visor (id, objeto o null anónimo). @param profile Perfil con id y visibilidad. @returns True si puede verlo.
 */
export const profileVisibleTo = async (viewer: Viewer | string | null, profile: { id: string; visibilidad?: string | null }): Promise<boolean> => {
	const id = viewerId(viewer);
	if (isAdmin(viewer)) return true;
	if (id && id === profile.id) return true;
	const v = profile.visibilidad ?? 'publico';
	if (v === 'publico') return true;
	if (!id) return false;
	if (v === 'privado') return false;
	return await isFollower(id, profile.id);
}
