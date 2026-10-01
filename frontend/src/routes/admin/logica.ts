// TYPE: Functional
// ROLE: Lógica pura del panel admin (sin Svelte ni fetch, testeable en node).
// RESPONSIBILITY: Paginación, filtros de cliente y navegación por teclado del panel.
// MAIN OPERATION: rangoMostrado, filtrarUsuariosLocal, moverIndice, pestanaDesdeParam, debeCargarPanel.

/** Pestañas del panel (AC): usuarios, reportes con conteo, auditoría. */
export type PestanaAdmin = 'usuarios' | 'reportes' | 'auditoria';

/** Filtros que el backend no soporta y se aplican en cliente sobre la página. */
export interface FiltrosLocales {
	tipo: '' | 'persona' | 'empresa';
	altaDesde: string;
	altaHasta: string;
}

export const FILTROS_LOCALES_VACIOS: FiltrosLocales = { tipo: '', altaDesde: '', altaHasta: '' };

/** Fila mínima para filtrar en cliente (subconjunto de AdminUserRow). */
export interface FilaFiltrable {
	tipo_cuenta?: string;
	created_at: string;
}

/**
 * Texto del conteo (BI): "Mostrando 1–25" o "Mostrando 0" sin filas.
 * Sin total en el body de la API, el techo es offset + filas vistas.
 */
export function rangoMostrado(offset: number, vistos: number): string {
	if (vistos <= 0) return 'Mostrando 0';
	return `Mostrando ${offset + 1}–${offset + vistos}`;
}

/** Propósito: aplica tipo de cuenta y rango de alta sobre la página cargada. */
export function filtrarUsuariosLocal<T extends FilaFiltrable>(filas: T[], f: FiltrosLocales): T[] {
	return filas.filter((u) => {
		if (f.tipo && (u.tipo_cuenta ?? '') !== f.tipo) return false;
		const dia = u.created_at.slice(0, 10);
		if (f.altaDesde && dia < f.altaDesde) return false;
		if (f.altaHasta && dia > f.altaHasta) return false;
		return true;
	});
}

/** Propósito: mueve el foco por teclado en la tabla, acotado a [0, total). */
export function moverIndice(actual: number, delta: 1 | -1, total: number): number {
	if (total <= 0) return -1;
	return Math.min(total - 1, Math.max(0, actual + delta));
}

/** Propósito: lee ?tab= de la URL; cualquier valor raro cae a usuarios. */
export function pestanaDesdeParam(tab: string | null): PestanaAdmin {
	if (tab === 'reportes' || tab === 'auditoria') return tab;
	return 'usuarios';
}

/** Propósito: solo el admin autenticado recibe el bundle del panel (carga diferida). */
export function debeCargarPanel(autenticado: boolean, rol: string | null | undefined): boolean {
	return autenticado && rol === 'admin';
}
