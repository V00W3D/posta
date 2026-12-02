/**
 * TYPE: Functional
 * ROLE: Navegación por teclado del menú desplegable (DIS-11)
 * RESPONSIBILITY: Calcular el próximo ítem con flechas y bordes (Home/End)
 * MAIN OPERATION: indiceSiguiente(indice, total, tecla) con wrap circular
 */

/** Teclas de navegación que mueve el foco dentro del menú. */
export type TeclaMenu = 'ArrowDown' | 'ArrowUp' | 'Home' | 'End';

/**
 * Propósito: mover el foco entre ítems con wrap circular.
 * Si falla (total 0), devuelve -1 = sin foco válido.
 */
export const indiceSiguiente = (
	actual: number,
	total: number,
	tecla: TeclaMenu,
): number => {
	if (total <= 0) return -1;
	if (tecla === 'Home') return 0;
	if (tecla === 'End') return total - 1;
	const delta = tecla === 'ArrowDown' ? 1 : -1;
	return (actual + delta + total) % total;
}
