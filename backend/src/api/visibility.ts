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
import { orm } from '../db.ts';
import { and, eq } from 'drizzle-orm';
import { postOcultos } from '../schema/posts.ts';
import { links } from '../schema/social.ts';

// Fragmento SQL para listados sobre posts + autor (users).
// Uso: .where(and(vigente(), visiblePara(visor))) — no comparar visibilidad fuera de acá.
// One row per post level: which relationship grants visibility (K=1 for levels).
// WIRE: tipo/estado replicate vinculos literals; keep in sync with the schema.
/** One rule per post level: the tie (or condition) that grants visibility. */
export const LEVEL_RULES: Record<string, { tie?: { type: string; status?: string }; member?: boolean; ocultos?: boolean; selfOnly?: boolean; publicOnly?: boolean }> = {
	publica: { publicOnly: true },
	seguidores: { tie: { type: 'sigue', status: 'aceptado' } },
	cercanos: { tie: { type: 'cercano' } },
	personalizada: { tie: { type: 'sigue', status: 'aceptado' }, ocultos: true },
	solo_yo: { selfOnly: true },
	amigos: { tie: { type: 'amistad', status: 'aceptado' } },
	mejores: { tie: { type: 'mejor', status: 'aceptado' } },
	pareja: { tie: { type: 'pareja', status: 'aceptado' } },
};

/** EXISTS fragment for one tie need (viewer holds the tie toward the author). */
const tieExists = (v: SQL, tie: { type: string; status?: string }): SQL => {
	const status = tie.status ? sql` AND "vinculos"."estado" = ${tie.status}` : sql``;
	return sql`EXISTS (SELECT 1 FROM "vinculos" WHERE "vinculos"."origen_id" = ${v} AND "vinculos"."destino_id" = "postas"."author_id" AND "vinculos"."tipo" = ${tie.type}${status})`;
};

// Fragmento SQL para listados sobre posts + autor (users).
// Uso: .where(and(vigente(), visiblePara(visor))) — no comparar visibilidad fuera de acá.
/**
 * Fragmento SQL de visibilidad para listados (lo invisible no sale).
 * @param viewer Visor (id, objeto o null anónimo). @returns Fragmento SQL para el WHERE.
 */
export const visibleTo = (viewer: Viewer | string | null): SQL => {
	const id = viewerId(viewer);
	if (!id || isAdmin(viewer)) {
		if (isAdmin(viewer)) return sql`TRUE`;
		// Anónimo: solo posts publicas de perfiles no privados.
		return sql`("postas"."visibilidad" = 'publica' AND COALESCE("users"."visibilidad",'publico') = 'publico')`;
	}
	const v = sql`${id}::uuid`;
	const follower = tieExists(v, { type: 'sigue', status: 'aceptado' });
	const self = sql`"postas"."author_id" = ${v}`;
	// Publica: perfil abierto (o seguidor); igual que puedeVer.
	const publica = sql`("postas"."visibilidad" = 'publica' AND (COALESCE("users"."visibilidad",'publico') = 'publico' OR ${follower}))`;
	const byLevel: Record<string, SQL> = {
		seguidores: tieExists(v, LEVEL_RULES['seguidores'].tie!),
		cercanos: tieExists(v, LEVEL_RULES['cercanos'].tie!),
		personalizada: sql`(${tieExists(v, LEVEL_RULES['personalizada'].tie!)} AND NOT EXISTS (SELECT 1 FROM "post_ocultos" WHERE "post_ocultos"."post_id" = "postas"."id" AND "post_ocultos"."user_id" = ${v}))`,
		amigos: tieExists(v, LEVEL_RULES['amigos'].tie!),
		mejores: tieExists(v, LEVEL_RULES['mejores'].tie!),
		pareja: tieExists(v, LEVEL_RULES['pareja'].tie!),
	};
	const conds: SQL[] = [self, publica];
	for (const [level, cond] of Object.entries(byLevel)) conds.push(sql`"postas"."visibilidad" = ${level} AND ${cond}`);
	return sql`(${sql.join(conds, sql` OR `)})`;
};

// Chequeo unitario para un recurso ya cargado (detalle, perfil, notificación).
// recurso: { authorId, visibilidad, autorVisibilidad?, postId? }
/**
 * Chequeo unitario para un recurso ya cargado (detalle, perfil, notificación).
 * @param viewer Visor (id, objeto o null anónimo). @param resource Recurso con autor y niveles de visibilidad. @returns True si puede verlo.
 */
export const canSee = async (
	viewer: Viewer | string | null,
	resource: {
		authorId: string;
		visibilidad: string;
		autorVisibilidad?: string | null;
		postId?: string | null;
	}
): Promise<boolean> => {
	const id = viewerId(viewer);
	if (isAdmin(viewer)) return true;
	if (id && id === resource.authorId) return true;
	const visibilidad = resource.visibilidad ?? 'publica';
	if (visibilidad === 'solo_yo') return false;
	if (visibilidad === 'publica') {
		if ((resource.autorVisibilidad ?? 'publico') === 'privado' && (!id || id !== resource.authorId)) {
			// Perfil privado oculta hasta lo público salvo seguidores.
			if (!id) return false;
			return await hasTie(id, resource.authorId, 'sigue', 'aceptado');
		}
		return true;
	}
	if (!id) return false;
	if (visibilidad === 'personalizada') {
		if (!(await hasTie(id, resource.authorId, 'sigue', 'aceptado'))) return false;
		if (!resource.postId) return true;
		const rows = await orm()
			.select({ postId: postOcultos.postId })
			.from(postOcultos)
			.where(and(eq(postOcultos.postId, resource.postId), eq(postOcultos.userId, id)))
			.limit(1);
		return !rows[0];
	}
	const rule = LEVEL_RULES[visibilidad];
	if (rule?.tie) return await hasTie(id, resource.authorId, rule.tie.type, rule.tie.status);
	return false;
}

/** Single tie check behind every level rule (follower, close, bond). */
export const hasTie = async (viewerId: string, authorId: string, type: string, status?: string): Promise<boolean> => {
	if (viewerId === authorId) return true;
	const conds = [eq(links.originId, viewerId), eq(links.destinationId, authorId), eq(links.type, type)];
	if (status) conds.push(eq(links.status, status));
	const rows = await orm().select({ id: links.id }).from(links).where(and(...conds)).limit(1);
	return Boolean(rows[0]);
};

export const isUserPrivate = (visibility: string | null | undefined): boolean => {
	return (visibility ?? 'publico') === 'privado';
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
	return await hasTie(id, profile.id, 'sigue', 'aceptado');
}
