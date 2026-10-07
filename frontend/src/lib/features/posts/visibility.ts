// TYPE: Functional
// ROLE: Niveles de visibilidad de postas para el composer (PRIV-03)
// RESPONSIBILITY: Catálogo de 4 niveles con icono, default de ajustes y regla de grupo/excluidos
// MAIN OPERATION: Opciones + validación visibilidad/grupo/excluidos antes de publicar

/** Nivel de visibilidad de una posta: quién puede verla. */
export type VisibilidadPosta = 'publica' | 'seguidores' | 'grupo' | 'personalizada';

/** Los 4 niveles con etiqueta e icono único para el selector superior. */
export const VISIBILIDADES: ReadonlyArray<{ value: VisibilidadPosta; label: string; icon: string }> = [
	{ value: 'publica', label: 'Pública', icon: 'Earth' },
	{ value: 'seguidores', label: 'Amigos', icon: 'UserCheck' },
	{ value: 'grupo', label: 'Grupal', icon: 'Users' },
	{ value: 'personalizada', label: 'Personalizada', icon: 'UserX' }
];

/** Propósito: dice si el nivel es válido (lo que el backend acepta en `visibilidad`). */
export const esVisibilidad = (v: unknown): v is VisibilidadPosta => {
	return VISIBILIDADES.some((o) => o.value === v);
}

/**
 * Propósito: resuelve el default desde los ajustes de privacidad.
 * Valores viejos (`cercanos`, `solo_yo`) caen a `publica`; `grupo` y
 * `personalizada` no pueden ser default y también caen a `publica`.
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
