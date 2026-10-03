/**
 * @module forms
 * @description Ayudas de formulario compartidas (register): pasar texto
 *              coma-separado a lista y soltar el foco sin parpadeo al tabular.
 */

/**
 * "a, b" → ["a", "b"] (el backend pide arreglos de nombres).
 *
 * @param v - Texto coma-separado.
 * @returns Partes recortadas sin vacíos.
 */
/** Símbolo exportado `comaALista`. */
export const comaALista = (v: string): string[] => {
	return v
		.split(',')
		.map((p) => p.trim())
		.filter(Boolean);
}

/**
 * Limpia el foco solo si abandonó inputs/selects (evita parpadeo al tabular).
 * Difiere un cuadro para que `activeElement` ya esté actualizado.
 *
 * @param alSalir - Callback que limpia el estado de foco del llamador.
 */
/** Símbolo exportado `desenfocar`. */
export const desenfocar = (alSalir: () => void): void => {
	requestAnimationFrame(() => {
		if (
			!(document.activeElement instanceof HTMLInputElement) &&
			!(document.activeElement instanceof HTMLSelectElement)
		)
			alSalir();
	});
}
