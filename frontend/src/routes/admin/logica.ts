// TYPE: Functional
// ROLE: Lógica pura del panel admin (sin Svelte ni fetch, testeable en node).
// RESPONSIBILITY: Paginación, filtros de cliente y navegación por teclado del panel.
// MAIN OPERATION: rangoMostrado, filtrarUsuariosLocal, moverIndice, pestanaDesdeParam, debeCargarPanel.

/** Pestañas del panel (AC): usuarios, reportes con conteo, auditoría. */
export type PestanaAdmin = 'usuarios' | 'reportes' | 'auditoria';

/** Filtros que el backend no soporta y se aplican en cliente sobre la página. */
export type FiltrosLocales = {
	tipo: '' | 'persona' | 'empresa';
	altaDesde: string;
	altaHasta: string;
};

export const FILTROS_LOCALES_VACIOS: FiltrosLocales = { tipo: '', altaDesde: '', altaHasta: '' };

/** Fila mínima para filtrar en cliente (subconjunto de AdminUserRow). */
export type FilaFiltrable = {
	tipo_cuenta?: string;
	created_at: string;
};

/**
 * Texto del conteo (BI): "Mostrando 1–25" o "Mostrando 0" sin filas.
 * Sin total en el body de la API, el techo es offset + filas vistas.
 */
export const rangoMostrado = (offset: number, seen: number): string => {
	if (seen <= 0) return 'Mostrando 0';
	return `Mostrando ${offset + 1}–${offset + seen}`;
}

/** Propósito: aplica tipo de cuenta y rango de alta sobre la página cargada. */
export const filtrarUsuariosLocal = <T extends FilaFiltrable>(rows: T[], filters: FiltrosLocales): T[] => {
	return rows.filter((row) => {
		if (filters.tipo && (row.tipo_cuenta ?? '') !== filters.tipo) return false;
		const day = row.created_at.slice(0, 10);
		if (filters.altaDesde && day < filters.altaDesde) return false;
		if (filters.altaHasta && day > filters.altaHasta) return false;
		return true;
	});
}

/** Propósito: mueve el foco por teclado en la tabla, acotado a [0, total). */
export const moverIndice = (current: number, delta: 1 | -1, total: number): number => {
	if (total <= 0) return -1;
	return Math.min(total - 1, Math.max(0, current + delta));
}

/** Propósito: lee ?tab= de la URL; cualquier valor raro cae a usuarios. */
export const pestanaDesdeParam = (tab: string | null): PestanaAdmin => {
	if (tab === 'reportes' || tab === 'auditoria') return tab;
	return 'usuarios';
}

/** Propósito: solo el admin autenticado recibe el bundle del panel (carga diferida). */
export const debeCargarPanel = (isAuthenticated: boolean, role: string | null | undefined): boolean => {
	return isAuthenticated && role === 'admin';
}

/** Acciones de moderación sobre un reporte (CU-UI-29-01, flujo principal paso 3). */
export type AccionReporte = 'descartar' | 'ocultar' | 'restaurar' | 'advertir' | 'suspender' | 'baja';

export const ACCIONES_REPORTE: AccionReporte[] = ['descartar', 'ocultar', 'restaurar', 'advertir', 'suspender', 'baja'];

const REPORT_LABELS: Record<AccionReporte, string> = {
	descartar: 'Descartar',
	ocultar: 'Ocultar contenido',
	restaurar: 'Restaurar',
	advertir: 'Advertir',
	suspender: 'Suspender',
	baja: 'Dar de baja'
};

/** Propósito: etiqueta visible de cada acción de moderación de reportes. */
export const etiquetaAccionReporte = (action: AccionReporte): string => {
	return REPORT_LABELS[action];
}

/**
 * Propósito: dice si la acción pide motivo obligatorio (toda acción
 * destructiva; sin motivo no se envía — CU-UI-29-01 alternativo).
 */
export const accionRequiereMotivo = (action: AccionReporte): boolean => {
	return action !== 'descartar' && action !== 'restaurar';
}

/**
 * Propósito: texto del modal que muestra quién quedará registrado en la
 * auditoría (CA-UI-29-01: toda acción lo muestra).
 */
export const textoAuditoria = (actor: string): string => {
	return `Se registra en la auditoría como ${actor}.`;
}
