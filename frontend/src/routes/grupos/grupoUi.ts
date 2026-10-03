// TYPE: Functional
// ROLE: Lógica pura de las pantallas de grupo (UI-24 crear, UI-23 ver).
// RESPONSIBILITY: Validar slug/nombre de grupo, sugerir slug libre,
// extraer la sugerencia del 409, etiquetar roles y decidir
// permisos de gestión y publicación sin tocar el DOM ni la red.
// MAIN OPERATION: validarSlugGrupo + normalizarSlug + sugerirSlug +
// sugerenciaDeError + etiquetaRol + puedeGestionar.

import { GRUPO_LIMITS } from 'posta-shared';

/** Resultado de validar el slug en el formulario de crear grupo. */
export type VeredictoSlug = {
	ok: boolean;
	mensaje: string | null;
};

/**
 * Propósito: validar el @slug con la misma regla del backend (3-30,
 * minúsculas, números, - y _, sin guiones/raya en los bordes).
 * Qué falla si: el backend responde 400/409 al crear. Efecto: veredicto.
 */
export const validarSlugGrupo = (slug: string): VeredictoSlug => {
	const v = slug.trim().toLowerCase();
	if (!v) return { ok: false, mensaje: 'Elegí un @slug para tu grupo.' };
	// Interior del slug: el total es 3–30 con primer y último alfanuméricos.
	const interiorMin = GRUPO_LIMITS.slug.min - 2;
	const interiorMax = GRUPO_LIMITS.slug.max - 2;
	if (!new RegExp(`^[a-z0-9][a-z0-9_-]{${interiorMin},${interiorMax}}[a-z0-9]$`).test(v))
		return { ok: false, mensaje: 'De 3 a 30: minúsculas, números, - y _.' };
	return { ok: true, mensaje: null };
}

/** Propósito: normalizar el slug antes de enviarlo (trim + minúsculas). */
export const normalizarSlug = (slug: string): string => {
	return slug.trim().toLowerCase();
}

/**
 * Propósito: sugerencia local de slug libre cuando el @slug está ocupado
 * (el vivo por GET no trae la del servidor; el 409 sí y tiene prioridad).
 * Qué falla si: la sugerencia también está ocupada. Efecto: slug candidato.
 */
export const sugerirSlug = (slug: string): string => {
	const base = normalizarSlug(slug).replace(/[^a-z0-9_-]/g, '') || 'grupo';
	return `${base}-${Math.floor(100 + Math.random() * 900)}`;
}

/**
 * Propósito: extraer la sugerencia de slug libre del 409 de POST /grupos
 * (ApiError.sugerencia, del envelope del backend).
 * Qué falla si: el error no es un 409 con sugerencia. Efecto: slug o null.
 */
export const sugerenciaDeError = (e: unknown): string | null => {
	if (typeof e !== 'object' || e === null) return null;
	const s = (e as { status?: unknown; sugerencia?: unknown }).sugerencia;
	if ((e as { status?: unknown }).status !== 409 || typeof s !== 'string' || !s.trim())
		return null;
	return s.trim();
}

/**
 * Propósito: traducir el rol del backend a la insignia visible.
 * Qué falla si: un rol nuevo muestra su crudo. Efecto: etiqueta en español.
 */
export const etiquetaRol = (rol: string): string => {
	if (rol === 'owner') return 'Fundador';
	if (rol === 'admin') return 'Admin';
	if (rol === 'moderador') return 'Moderador';
	return 'Miembro';
}

/** Propósito: solo owner/admin (o admin del sitio) ven y usan la gestión. */
export const puedeGestionar = (
	membresia: { rol: string; estado: string } | null,
	esAdminSitio: boolean
): boolean => {
	if (esAdminSitio) return true;
	if (!membresia || membresia.estado !== 'activo') return false;
	return membresia.rol === 'owner' || membresia.rol === 'admin';
}

/** Propósito: solo miembros activos publican como grupo. */
export const puedePublicar = (membresia: { rol: string; estado: string } | null): boolean => {
	return membresia?.estado === 'activo';
}

/** Propósito: texto del botón principal según el vínculo propio. */
export const etiquetaAccionPrincipal = (membresia: { rol: string; estado: string } | null): string => {
	if (!membresia) return 'Unirme';
	if (membresia.estado === 'solicitud') return 'Solicitud enviada';
	if (membresia.estado === 'invitado') return 'Aceptar invitación';
	return 'Miembro';
}
