// TYPE: Functional
// ROLE: Navegación por teclado del control segmentado (DIS-37).
// RESPONSIBILITY: Calcular el siguiente segmento con flechas (circular).
// MAIN OPERATION: nextSegment devuelve el índice o null si la tecla no navega.

/**
 * Siguiente segmento con flechas/Home/End (circular en flechas).
 * @param current Actual (-1 ninguno); @param total Cantidad; @param key Tecla; @returns Índice o null.
 */
export const nextSegment = (current: number, total: number, key: string): number | null => {
	if (total < 2) return null;
	if (key === 'Home') return 0;
	if (key === 'End') return total - 1;
	const back = key === 'ArrowLeft' || key === 'ArrowUp';
	const forward = key === 'ArrowRight' || key === 'ArrowDown';
	if (!back && !forward) return null;
	const from = current < 0 ? (forward ? -1 : 0) : current;
	return (from + (forward ? 1 : -1) + total) % total;
};
