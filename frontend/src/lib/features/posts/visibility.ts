// TYPE: Functional
// ROLE: Niveles de visibilidad de postas para el formulario (UI-47 sobre PRIV-03)
// RESPONSIBILITY: Catálogo de 5 niveles, default de ajustes y regla de grupo
// MAIN OPERATION: Opciones visibles según grupo + validación grupo-sin-grupo

/** Nivel de visibilidad de una posta (PRIV-03). */
export type VisibilidadPosta = 'publica' | 'seguidores' | 'cercanos' | 'grupo' | 'solo_yo';

/** Los 5 niveles con etiqueta rioplatense para el selector. */
export const VISIBILIDADES: ReadonlyArray<{ value: VisibilidadPosta; label: string }> = [
	{ value: 'publica', label: 'Pública' },
	{ value: 'seguidores', label: 'Seguidores' },
	{ value: 'cercanos', label: 'Cercanos' },
	{ value: 'grupo', label: 'Grupo' },
	{ value: 'solo_yo', label: 'Solo yo' }
];

/** Propósito: dice si el nivel es válido (lo que el backend acepta en `visibilidad`). */
export const esVisibilidad = (v: unknown): v is VisibilidadPosta => {
	return VISIBILIDADES.some((o) => o.value === v);
}

/**
 * Propósito: resuelve el default desde los ajustes de privacidad.
 * `solo_yo` y cía se respetan; `grupo` no puede ser default (exige grupo
 * elegido) y cualquier valor raro cae a `publica` (default de PRIV-03).
 */
/** Símbolo exportado `defaultVisibilidad`. */
export const defaultVisibilidad = (settings: { visibilidad_default?: unknown } | null): VisibilidadPosta => {
	const v = settings?.visibilidad_default;
	if (v === 'grupo') return 'publica';
	return esVisibilidad(v) ? v : 'publica';
}

/**
 * Propósito: opciones del selector; `Grupo` solo se ofrece con grupo
 * elegido (CU-UI-47-01: sin grupo no se ofrece).
 */
export const opcionesVisibilidad = (tengoGrupo: boolean): typeof VISIBILIDADES => {
	if (tengoGrupo) return VISIBILIDADES;
	return VISIBILIDADES.filter((o) => o.value !== 'grupo');
}

/** Propósito: la vista previa muestra el candado si no es pública. */
export const conCandado = (v: VisibilidadPosta): boolean => {
	return v !== 'publica';
}

/**
 * Propósito: valida visibilidad+grupo antes de publicar (el backend
 * responde 400 con field=visibilidad ante `grupo` sin grupo).
 */
export const validarVisibilidad = (
	visibility: VisibilidadPosta,
	groupSlug: string
): string | null => {
	if (!esVisibilidad(visibility)) return 'Elegí quién puede verla';
	if (visibility === 'grupo' && !groupSlug.trim())
		return 'Elegí un grupo para la visibilidad de grupo';
	return null;
}
