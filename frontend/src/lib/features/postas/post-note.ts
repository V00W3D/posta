// TYPE: Functional
// ROLE: ver marcador original abajo.
// RESPONSIBILITY: extraído de logic.ts (R4: un archivo por responsabilidad).

/**
 * @module posta
 * @description Lógica pura del Posta (DIS-04): dato clave por canal,
 *              verbos visibles (≤2 + Más) y renglones recortados.
 */


/** Dato clave CD por canal: una sola cosa, definida por plantilla. */
export const keyDetailOf = (
	category: string,
	post: {
		precio?: string | null;
		moneda?: string | null;
		fecha?: string | null;
		zona?: string | null;
		vistoEn?: string | null;
	}
): { kind: 'precio' | 'fecha' | 'lugar' | 'nada'; text: string } => {
	if (category === 'mercado' && post.precio) {
		return { kind: 'precio', text: post.moneda ? `${post.moneda} ${post.precio}` : post.precio };
	}
	if (category === 'eventos' && post.fecha) return { kind: 'fecha', text: post.fecha };
	const place = post.vistoEn ?? post.zona;
	if (place) return { kind: 'lugar', text: place };
	return { kind: 'nada', text: '' };
}

/** Renglones CC: hasta 3 pares etiqueta/valor de la plantilla. */
export const rowsOf = (
	items: Array<{ label: string; value: string }>,
	max = 3
): Array<{ label: string; value: string }> => {
	return items.filter((r) => r.label.trim() && r.value.trim()).slice(0, max);
}
