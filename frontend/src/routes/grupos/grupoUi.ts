// TYPE: Functional
// ROLE: Lógica pura de las pantallas de grupo (UI-15).
// RESPONSIBILITY: Validar slug/nombre de grupo, etiquetar roles y decidir
// permisos de gestión y publicación sin tocar el DOM ni la red.
// MAIN OPERATION: validarSlugGrupo + estadoDisponibilidad + etiquetaRol + puedeGestionar.

import { GRUPO_LIMITS } from 'posta-shared';

/** Resultado de validar el slug en el formulario de crear grupo. */
export interface VeredictoSlug {
	ok: boolean;
	mensaje: string | null;
}

/**
 * Propósito: validar el @slug con la misma regla del backend (3-30,
 * minúsculas, números, - y _, sin guiones/raya en los bordes).
 * Qué falla si: el backend responde 400/409 al crear. Efecto: veredicto.
 */
export function validarSlugGrupo(slug: string): VeredictoSlug {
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
export function normalizarSlug(slug: string): string {
	return slug.trim().toLowerCase();
}

/**
 * Propósito: traducir el rol del backend a la insignia visible.
 * Qué falla si: un rol nuevo muestra su crudo. Efecto: etiqueta en español.
 */
export function etiquetaRol(rol: string): string {
	if (rol === 'owner') return 'Fundador';
	if (rol === 'admin') return 'Admin';
	if (rol === 'moderador') return 'Moderador';
	return 'Miembro';
}

/** Propósito: solo owner/admin (o admin del sitio) ven y usan la gestión. */
export function puedeGestionar(
	membresia: { rol: string; estado: string } | null,
	esAdminSitio: boolean
): boolean {
	if (esAdminSitio) return true;
	if (!membresia || membresia.estado !== 'activo') return false;
	return membresia.rol === 'owner' || membresia.rol === 'admin';
}

/** Propósito: solo miembros activos publican como grupo. */
export function puedePublicar(membresia: { rol: string; estado: string } | null): boolean {
	return membresia?.estado === 'activo';
}

/** Propósito: texto del botón principal según el vínculo propio. */
export function etiquetaAccionPrincipal(membresia: { rol: string; estado: string } | null): string {
	if (!membresia) return 'Unirme';
	if (membresia.estado === 'solicitud') return 'Solicitud enviada';
	if (membresia.estado === 'invitado') return 'Aceptar invitación';
	return 'Miembro ✓';
}
