// TYPE: Functional
// ROLE: Single visibility predicate for postas, profiles and groups (PRIV-01).
// RESPONSIBILITY: Decide what each viewer sees with one SQL fragment and one unit check.
// MAIN OPERATION: visiblePara builds the WHERE; puedeVer decides over a loaded resource.

/** Viewer identity: id plus optional role (admin bypasses everything). */
export type Visor = { id: string; rol?: string } | null;

/** Extracts the viewer id (null when anonymous). */
const visorId = (v: Visor | string | null): string | null => {
	if (!v) return null;
	return typeof v === 'string' ? v : (v.id ?? null);
};

/** True when the viewer carries the admin role. */
const esAdmin = (v: Visor | string | null): boolean => {
	if (!v || typeof v === 'string') return false;
	return v.rol === 'admin';
};

// Propósito: ninguna consulta escribe condiciones de visibilidad por su
// cuenta; todas usan visiblePara (listados) o puedeVer (detalle).
// Si falla, lo invisible se responde 404 igual que lo inexistente (sin oráculo).
// Niveles posta: publica|seguidores|cercanos|grupo|solo_yo. Perfil: publico|
// seguidores|privado. Grupo: publico|privado. Autor y admin siempre ven.
// PRIV-02 no existe: default de posta nueva = publica (comentario, no ajuste).

import { sql, type SQL } from 'drizzle-orm';

// Fragmento SQL para listados sobre postas + autor (users) + grupo.
// Uso: .where(and(vigente(), visiblePara(visor))) — no comparar visibilidad fuera de acá.
export const visiblePara = (visor: Visor | string | null): SQL => {
	const id = visorId(visor);
	if (!id || esAdmin(visor)) {
		if (esAdmin(visor)) return sql`TRUE`;
		// Anónimo: solo postas publicas de perfiles no privados y grupos no privados.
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
	)`;
}

// Chequeo unitario para un recurso ya cargado (detalle, perfil, notificación).
// recurso: { authorId, visibilidad, grupoId?, autorVisibilidad?, grupoVisibilidad?, esMiembro? }
export const puedeVer = async (
	visor: Visor | string | null,
	recurso: {
		authorId: string;
		visibilidad: string;
		grupoId?: string | null;
		autorVisibilidad?: string | null;
		grupoVisibilidad?: string | null;
		esMiembro?: boolean;
	}
): Promise<boolean> => {
	const id = visorId(visor);
	if (esAdmin(visor)) return true;
	if (id && id === recurso.authorId) return true;
	const vis = recurso.visibilidad ?? 'publica';
	if (vis === 'solo_yo') return false;
	if (vis === 'grupo') {
		if (!recurso.grupoId) return false;
		if (recurso.esMiembro === true) return true;
		if (recurso.esMiembro === false) return false;
		if (!id) return false;
		const { orm } = await import('../config/pgsql.ts');
		const { grupoMiembros } = await import('../schema.ts');
		const { and, eq } = await import('drizzle-orm');
		const filas = await orm()
			.select({ id: grupoMiembros.id })
			.from(grupoMiembros)
			.where(and(eq(grupoMiembros.grupoId, recurso.grupoId), eq(grupoMiembros.userId, id), eq(grupoMiembros.estado, 'activo')))
			.limit(1);
		return Boolean(filas[0]);
	}
	if (vis === 'publica') {
		if ((recurso.autorVisibilidad ?? 'publico') === 'privado' && (!id || id !== recurso.authorId)) {
			// Perfil privado oculta hasta lo público salvo seguidores.
			if (!id) return false;
			return await esSeguidor(id, recurso.authorId);
		}
		if (recurso.grupoId && (recurso.grupoVisibilidad ?? 'publico') === 'privado') {
			if (!id) return false;
			const { orm } = await import('../config/pgsql.ts');
			const { grupoMiembros } = await import('../schema.ts');
			const { and, eq } = await import('drizzle-orm');
			const filas = await orm()
				.select({ id: grupoMiembros.id })
				.from(grupoMiembros)
				.where(and(eq(grupoMiembros.grupoId, recurso.grupoId), eq(grupoMiembros.userId, id), eq(grupoMiembros.estado, 'activo')))
				.limit(1);
			return Boolean(filas[0]);
		}
		return true;
	}
	if (!id) return false;
	if (vis === 'seguidores') return await esSeguidor(id, recurso.authorId);
	if (vis === 'cercanos') return await esCercano(id, recurso.authorId);
	return false;
}

export const esSeguidor = async (visorId: string, autorId: string): Promise<boolean> => {
	if (visorId === autorId) return true;
	const { orm } = await import('../config/pgsql.ts');
	const { vinculos } = await import('../schema.ts');
	const { and, eq } = await import('drizzle-orm');
	const filas = await orm()
		.select({ id: vinculos.id })
		.from(vinculos)
		.where(and(eq(vinculos.origenId, visorId), eq(vinculos.destinoId, autorId), eq(vinculos.tipo, 'sigue'), eq(vinculos.estado, 'aceptado')))
		.limit(1);
	return Boolean(filas[0]);
}

export const esCercano = async (visorId: string, autorId: string): Promise<boolean> => {
	if (visorId === autorId) return true;
	const { orm } = await import('../config/pgsql.ts');
	const { vinculos } = await import('../schema.ts');
	const { and, eq } = await import('drizzle-orm');
	const filas = await orm()
		.select({ id: vinculos.id })
		.from(vinculos)
		.where(and(eq(vinculos.origenId, visorId), eq(vinculos.destinoId, autorId), eq(vinculos.tipo, 'cercano')))
		.limit(1);
	return Boolean(filas[0]);
}

// Grupo privado: solo el nivel 'privado' pide solicitud al unirse; el resto
// entra directo. Centraliza la comparación para que ningún módulo decida
// por nivel de grupo por su cuenta (PRIV-02).
export const isGroupPrivate = (visibilidad: string | null | undefined): boolean => {
	return (visibilidad ?? 'publico') === 'privado';
}

// Normaliza la visibilidad de grupo a 'publico'|'privado' (default publico).
// Usar al crear/editar grupo en vez de comparar el nivel a mano (PRIV-02).
export const normalizeGroupVisibility = (visibilidad: unknown): 'publico' | 'privado' => {
	return visibilidad === 'privado' ? 'privado' : 'publico';
}

// Valida la visibilidad de grupo: solo 'publico'|'privado', resto es Error
// (el llamador lo convierte a 400 con campo). Usar en vez de comparar a mano.
export const validateGroupVisibility = (visibilidad: unknown): 'publico' | 'privado' => {
	if (visibilidad !== 'publico' && visibilidad !== 'privado') throw new Error('visibilidad: publico o privado');
	return visibilidad;
}

// Posta pública: solo 'publica' muestra título en la tarjeta de compartir
// (POST-22) y es visible sin sesión. Centraliza la comparación (PRIV-02).
export const isPublicPost = (visibilidad: string | null | undefined): boolean => {
	return (visibilidad ?? 'publica') === 'publica';
}

// Posta de grupo: el nivel 'grupo' exige publicar con grupo_id presente.
// Centraliza la comparación para validar al crear/editar (PRIV-03).
export const isGroupPost = (visibilidad: string | null | undefined): boolean => {
	return visibilidad === 'grupo';
}

// Perfil visible: publico siempre; seguidores solo seguidores/autor/admin; privado solo autor/admin.
export const perfilVisiblePara = async (visor: Visor | string | null, perfil: { id: string; visibilidad?: string | null }): Promise<boolean> => {
	const id = visorId(visor);
	if (esAdmin(visor)) return true;
	if (id && id === perfil.id) return true;
	const v = perfil.visibilidad ?? 'publico';
	if (v === 'publico') return true;
	if (!id) return false;
	if (v === 'privado') return false;
	return await esSeguidor(id, perfil.id);
}
