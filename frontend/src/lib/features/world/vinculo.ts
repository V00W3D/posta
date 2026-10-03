// TYPE: Functional
// ROLE: Etiqueta del botón de vínculo con una cuenta (UI-45).
// RESPONSIBILITY: Mapear estado de vínculo a etiqueta visible.
// MAIN OPERATION: etiquetaVinculo — estado → Seguir/Siguiendo/Solicitado.

/** Estado que devuelve GET /usuarios/:username/vinculo. */
export type RelationshipStatus = 'sigue' | 'pendiente' | 'ninguno' | string;

/** Etiqueta del botón según el estado real del vínculo (UI-45 CD). */
export const etiquetaVinculo = (status: RelationshipStatus): 'Seguir' | 'Siguiendo' | 'Solicitado' => {
	if (status === 'sigue') return 'Siguiendo';
	if (status === 'pendiente') return 'Solicitado';
	return 'Seguir';
}
