/**
 * @module sin-conexion
 * @description Texto y transición de la franja UI-34: aparece sin red y
 *              desaparece al volverla, con reintento solo al recuperar.
 */

export const TEXTO_SIN_CONEXION =
	'Sin conexión. Mostrando lo último que viste.' as const;

export type NetworkStatus = 'en-linea' | 'sin-conexion';

/** `offline` muestra la franja; `online` la oculta y pide reintentar. */
export const networkTransition = (status: NetworkStatus, evento: 'offline' | 'online'): {
	status: NetworkStatus;
	retry: boolean;
} => {
	if (evento === 'offline') return { status: 'sin-conexion', retry: false };
	return { status: 'en-linea', retry: status === 'sin-conexion' };
}
