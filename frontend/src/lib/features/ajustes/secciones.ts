// TYPE: Contract
// ROLE: Secciones y reglas de navegación de /ajustes
// RESPONSIBILITY: Catálogo único de secciones de ajustes y su movimiento por teclado
// DEFINED: AJUSTES_SECCIONES, moverSeccion, redirectLogin

/** Sección de /ajustes. Id coincide con el hash (#perfil, etc.). */
export interface AjusteSeccion {
	id: 'perfil' | 'seguridad' | 'privacidad' | 'avisos' | 'datos';
	titulo: string;
}

export const AJUSTES_SECCIONES: AjusteSeccion[] = [
	{ id: 'perfil', titulo: 'Perfil' },
	{ id: 'seguridad', titulo: 'Seguridad' },
	{ id: 'privacidad', titulo: 'Privacidad' },
	{ id: 'avisos', titulo: 'Avisos' },
	{ id: 'datos', titulo: 'Datos' }
];

export type AjusteSeccionId = AjusteSeccion['id'];

/** Propósito: mueve el índice de sección con reborde (teclado ←/→). */
export function moverSeccion(actual: number, delta: 1 | -1, total: number): number {
	if (total <= 0) return -1;
	return (actual + delta + total) % total;
}

/** Propósito: decide si un visitante va a login con redirect a /ajustes. */
export function redirectLogin(listo: boolean, autenticado: boolean): string | null {
	if (!listo) return null;
	return autenticado ? null : '/login?redirect=/ajustes';
}
