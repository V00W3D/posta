/**
 * @module sin-conexion
 * @description Texto y transición de la franja UI-34: aparece sin red y
 *              desaparece al volverla, con reintento solo al recuperar.
 */

export const TEXTO_SIN_CONEXION =
	'Sin conexión. Mostrando lo último que viste.' as const;

export type EstadoRed = 'en-linea' | 'sin-conexion';

/** `offline` muestra la franja; `online` la oculta y pide reintentar. */
export const transicionRed = (estado: EstadoRed, evento: 'offline' | 'online'): {
	estado: EstadoRed;
	reintentar: boolean;
} => {
	if (evento === 'offline') return { estado: 'sin-conexion', reintentar: false };
	return { estado: 'en-linea', reintentar: estado === 'sin-conexion' };
}
