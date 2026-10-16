// TYPE: Functional
// ROLE: Error helpers: offline strip and classifier.
// RESPONSIBILITY: Offline detection and error classification.
// DEFINES: ver marcadores por bloque.


// ── sinConexion.ts: sinConexion.ts ──
/**
 * @module sin-conexion
 * @description Texto y transición de la franja UI-34: aparece sin red y
 *              desaparece al volverla, con reintento solo al recuperar.
 */

/** Texto de la franja sin red (muestra lo último visto). */
export const TEXT_OFFLINE =
	'Sin conexión. Mostrando lo último que viste.' as const;

/** Estado de red de la franja UI-34: en línea o sin conexión. */
export type NetworkStatus = 'en-linea' | 'sin-conexion';

/** `offline` muestra la franja; `online` la oculta y pide reintentar. */
export const networkTransition = (status: NetworkStatus, evento: 'offline' | 'online'): {
	status: NetworkStatus;
	retry: boolean;
} => {
	if (evento === 'offline') return { status: 'sin-conexion', retry: false };
	return { status: 'en-linea', retry: status === 'sin-conexion' };
}

// ── clasificar.ts: clasificar.ts ──
/**
 * @module clasificar-error
 * @description Clasifica un status HTTP en la pantalla de error única de Posta.
 *              404/privado/borrado/bloqueado comparten pantalla; 500/503 otra.
 *              Sin rutas ni trazas: solo la categoría y textos fijos.
 */

/** Categoría de la pantalla de error única: no disponible o servidor. */
export type ErrorCategory = 'no-disponible' | 'servidor';

/** 404, 401, 403 y 410 son el mismo posta: no distingue inexistente de privado. */
export const classifyError = (status: number): ErrorCategory => {
	if (status === 404 || status === 401 || status === 403 || status === 410) return 'no-disponible';
	return 'servidor';
}

/** Textos del posta ya no clavado (404/401/403/410 comparten pantalla). */
export const TEXT_UNAVAILABLE = {
	titular: 'Esta publicación ya no existe',
	texto: 'Puede que lo hayan borrado o que ya no puedas verlo.'
} as const;

/** Textos cuando la dirección no corresponde a ninguna página (ruta sin match). */
export const TEXT_NOT_FOUND = {
	titular: 'Esta página no existe',
	texto: 'Revisá la dirección o volvé al feed.'
} as const;

/** Textos cuando algo se rompió del lado del servidor (500/503). */
export const TEXT_SERVER = {
	titular: 'Algo se rompió de nuestro lado',
	texto: 'Probá de nuevo en un rato. Si sigue pasando, pasanos el código de abajo.'
} as const;

/** Textos de la pantalla de mantenimiento (volvemos en un rato). */
export const TEXT_MAINTENANCE = {
	titular: 'VOLVEMOS EN UN RATO',
	texto: 'Estamos acomodando la ciudad. Probá de nuevo en unos minutos.'
} as const;

/** Extrae un `req_…` o UUID del mensaje de error sin mostrar trazas ni rutas. */
export const extractRequestId = (message: unknown): string | null => {
	if (typeof message !== 'string') return null;
	const m = message.match(/req_[A-Za-z0-9_-]{4,64}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
	return m ? m[0] : null;
}
