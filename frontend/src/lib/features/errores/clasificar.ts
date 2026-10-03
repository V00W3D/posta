/**
 * @module clasificar-error
 * @description Clasifica un status HTTP en la pantalla de error única de Posta.
 *              404/privado/borrado/bloqueado comparten pantalla; 500/503 otra.
 *              Sin rutas ni trazas: solo la categoría y textos fijos.
 */

export type CategoriaError = 'no-disponible' | 'servidor';

/** 404, 401, 403 y 410 son el mismo papelito: no distingue inexistente de privado. */
export const clasificarError = (status: number): CategoriaError => {
	if (status === 404 || status === 401 || status === 403 || status === 410) return 'no-disponible';
	return 'servidor';
}

export const TEXTO_NO_DISPONIBLE = {
	titular: 'ESTE PAPELITO YA NO ESTÁ CLAVADO',
	texto: 'Puede que lo hayan borrado o que ya no puedas verlo.'
} as const;

export const TEXTO_SERVIDOR = {
	titular: 'ALGO SE ROMPIÓ DE NUESTRO LADO',
	texto: 'Probá de nuevo en un rato. Si sigue pasando, pasanos el código de abajo.'
} as const;

export const TEXTO_MANTENIMIENTO = {
	titular: 'VOLVEMOS EN UN RATO',
	texto: 'Estamos acomodando la ciudad. Probá de nuevo en unos minutos.'
} as const;

/** Extrae un `req_…` del mensaje de error sin mostrar trazas ni rutas. */
export const extraerRequestId = (mensaje: unknown): string | null => {
	if (typeof mensaje !== 'string') return null;
	const m = mensaje.match(/req_[A-Za-z0-9_-]{4,64}/);
	return m ? m[0] : null;
}
