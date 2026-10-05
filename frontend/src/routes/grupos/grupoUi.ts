// TYPE: Functional
// ROLE: Lógica pura de las pantallas de grupo (UI-24 crear, UI-23 ver).
// RESPONSIBILITY: Validar slug/nombre de grupo, sugerir slug libre,
// extraer la sugerencia del 409, etiquetar roles y decidir
// permisos de gestión y publicación sin tocar el DOM ni la red.
// MAIN OPERATION: validarSlugGrupo + normalizarSlug + sugerirSlug +
// sugerenciaDeError + etiquetaRol + puedeGestionar.

import { GROUP_LIMITS } from '$lib/contracts/limits';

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
	const value = slug.trim().toLowerCase();
	if (!value) return { ok: false, mensaje: 'Elegí un @slug para tu grupo.' };
	// Interior del slug: el total es 3–30 con primer y último alfanuméricos.
	const innerMin = GROUP_LIMITS.slug.min - 2;
	const innerMax = GROUP_LIMITS.slug.max - 2;
	if (!new RegExp(`^[a-z0-9][a-z0-9_-]{${innerMin},${innerMax}}[a-z0-9]$`).test(value))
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
export const sugerenciaDeError = (error: unknown): string | null => {
	if (typeof error !== 'object' || error === null) return null;
	const suggestion = (error as { status?: unknown; sugerencia?: unknown }).sugerencia;
	if ((error as { status?: unknown }).status !== 409 || typeof suggestion !== 'string' || !suggestion.trim())
		return null;
	return suggestion.trim();
}

/**
 * Propósito: traducir el rol del backend a la insignia visible.
 * Qué falla si: un rol nuevo muestra su crudo. Efecto: etiqueta en español.
 */
export const labelRol = (role: string): string => {
	if (role === 'owner') return 'Fundador';
	if (role === 'admin') return 'Admin';
	if (role === 'moderador') return 'Moderador';
	return 'Miembro';
}

/** Propósito: solo owner/admin (o admin del sitio) ven y usan la gestión. */
export const puedeGestionar = (
	membership: { rol: string; estado: string } | null,
	isSiteAdmin: boolean
): boolean => {
	if (isSiteAdmin) return true;
	if (!membership || membership.estado !== 'activo') return false;
	return membership.rol === 'owner' || membership.rol === 'admin';
}

/** Propósito: solo miembros activos publican como grupo. */
export const puedePublicar = (membership: { rol: string; estado: string } | null): boolean => {
	return membership?.estado === 'activo';
}

/** Propósito: texto del botón principal según el vínculo propio. */
export const labelActionPrincipal = (membership: { rol: string; estado: string } | null): string => {
	if (!membership) return 'Unirme';
	if (membership.estado === 'solicitud') return 'Solicitud enviada';
	if (membership.estado === 'invitado') return 'Aceptar invitación';
	return 'Miembro';
}
