/**
 * @module clasificar-error
 * @description Clasifica un status HTTP en la pantalla de error única de Posta.
 *              404/privado/borrado/bloqueado comparten pantalla; 500/503 otra.
 *              Sin rutas ni trazas: solo la categoría y textos fijos.
 */

/** Categoría de la pantalla de error única: no disponible o servidor. */
export type ErrorCategory = 'no-disponible' | 'servidor';

/** 404, 401, 403 y 410 son el mismo papelito: no distingue inexistente de privado. */
export const classifyError = (status: number): ErrorCategory => {
	if (status === 404 || status === 401 || status === 403 || status === 410) return 'no-disponible';
	return 'servidor';
}

/** Textos del papelito ya no clavado (404/401/403/410 comparten pantalla). */
export const TEXTO_NO_DISPONIBLE = {
	titular: 'ESTE PAPELITO YA NO ESTÁ CLAVADO',
	texto: 'Puede que lo hayan borrado o que ya no puedas verlo.'
} as const;

/** Textos cuando algo se rompió del lado del servidor (500/503). */
export const TEXTO_SERVIDOR = {
	titular: 'ALGO SE ROMPIÓ DE NUESTRO LADO',
	texto: 'Probá de nuevo en un rato. Si sigue pasando, pasanos el código de abajo.'
} as const;

/** Textos de la pantalla de mantenimiento (volvemos en un rato). */
export const TEXTO_MANTENIMIENTO = {
	titular: 'VOLVEMOS EN UN RATO',
	texto: 'Estamos acomodando la ciudad. Probá de nuevo en unos minutos.'
} as const;

/** Extrae un `req_…` del mensaje de error sin mostrar trazas ni rutas. */
export const extractRequestId = (message: unknown): string | null => {
	if (typeof message !== 'string') return null;
	const m = message.match(/req_[A-Za-z0-9_-]{4,64}/);
	return m ? m[0] : null;
}
