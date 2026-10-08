// TYPE: Functional
// ROLE: Niveles de visibilidad de postas para el composer (PRIV-03)
// RESPONSIBILITY: Catálogo de 7 niveles con icono y color, default de ajustes y regla de grupo/excluidos
// MAIN OPERATION: Opciones + validación visibilidad/grupo/excluidos antes de publicar

import { POST_VISIBILITY_LEVELS, type PostVisibilityLevel } from '$lib/contracts/visibility';

/** Nivel de visibilidad: deriva del backend (9 de PRIV-01). */
export type VisibilidadPosta = PostVisibilityLevel;

/** Los 7 niveles con etiqueta, icono y color para el selector. */
export const VISIBILIDADES: ReadonlyArray<{
	value: VisibilidadPosta;
	label: string;
	icon: 'Earth' | 'UserCheck' | 'HandHeart' | 'BadgeCheck' | 'Heart' | 'Users' | 'SlidersHorizontal';
	color: string;
	soft: string;
}> = [
	{ value: 'publica', label: 'Pública', icon: 'Earth', color: 'var(--color-ink-900)', soft: 'var(--color-ink-100)' },
	{ value: 'seguidores', label: 'Seguidores', icon: 'UserCheck', color: 'var(--color-info)', soft: 'var(--color-info-soft)' },
	{ value: 'amigos', label: 'Amigos', icon: 'HandHeart', color: 'var(--color-success)', soft: 'var(--color-success-soft)' },
	{ value: 'mejores', label: 'Mejores', icon: 'BadgeCheck', color: 'var(--color-warning)', soft: 'var(--color-warning-soft)' },
	{ value: 'pareja', label: 'Pareja', icon: 'Heart', color: 'var(--color-danger)', soft: 'var(--color-danger-soft)' },
	{ value: 'grupo', label: 'Grupo', icon: 'Users', color: 'var(--color-brand)', soft: 'var(--color-brand-soft)' },
	{ value: 'personalizada', label: 'Elegir', icon: 'SlidersHorizontal', color: 'var(--color-ink-600)', soft: 'var(--color-ink-100)' }
];

/** Propósito: dice si el nivel es válido (lo que el backend acepta en `visibilidad`). */
export const esVisibilidad = (v: unknown): v is VisibilidadPosta => {
	return (POST_VISIBILITY_LEVELS as readonly string[]).includes(v as string);
}

/**
 * Etiqueta para un nivel fuera del selector (postas viejas `cercanos`/`solo_yo`):
 * muestra el valor crudo en vez de mentir con otro.
 */
export const labelVisibility = (v: VisibilidadPosta): string => {
	return VISIBILIDADES.find((o) => o.value === v)?.label ?? v;
}

/**
 * Propósito: resuelve el default desde los ajustes de privacidad.
 * Solo `publica` y `seguidores` pueden ser default; el resto cae a `publica`.
 */
/** Símbolo exportado `defaultVisibilidad`. */
export const defaultVisibilidad = (settings: { visibilidad_default?: unknown } | null): VisibilidadPosta => {
	const v = settings?.visibilidad_default;
	if (v === 'publica' || v === 'seguidores') return v;
	return 'publica';
}

/**
 * Propósito: valida visibilidad+grupo+excluidos antes de publicar (el backend
 * responde 400 con field=visibilidad/ocultos si algo falta).
 */
export const validarVisibilidad = (
	visibility: VisibilidadPosta,
	groupSlug: string,
	excluidos: number
): string | null => {
	if (!esVisibilidad(visibility)) return 'Elegí quién puede verla';
	if (visibility === 'grupo' && !groupSlug.trim()) return 'Elegí un grupo';
	if (visibility === 'personalizada' && excluidos === 0) return 'Marcá a quién no se la mostrás';
	return null;
}
