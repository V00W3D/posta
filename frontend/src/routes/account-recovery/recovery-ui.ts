/**
 * @module recovery-ui
 * @description Lógica pura del recupero (UI-05): textos fijos sin oráculo,
 *              lectura del token desde la URL y detección de enlace vencido.
 *              La URL se limpia con `replaceState` para que el token no quede
 *              en el historial ni se envíe a terceros.
 */

/** Aviso fijo tras pedir el enlace: idéntico exista o no la cuenta. */
export const AVISO_ENLACE_ENVIADO =
	'Si ese email existe, te mandamos un enlace. Puede tardar unos minutos.';

/** Título tarjeta pantalla 1. */
export const TITULO_PEDIR = '¿OLVIDASTE TU CONTRASEÑA?';

/** Título tarjeta pantalla 2. */
export const TITULO_ELEGIR = 'ELEGÍ UNA CONTRASEÑA NUEVA';

/** Mensaje de enlace vencido o usado. */
export const MENSAJE_ENLACE_VENCIDO = 'Este enlace ya no sirve.';

/** Mensaje de éxito del reseteo. */
export const MENSAJE_EXITO = 'Contraseña cambiada. Ya podés ingresar.';

/**
 * Lee el token de `?token=` de una URL.
 *
 * @param search - Query string (`location.search`).
 * @returns El token recortado o cadena vacía si no hay.
 */
export const leerToken = (search: string): string => {
	const params = new URLSearchParams(search);
	return (params.get('token') ?? '').trim();
}

/**
 * Limpia el token de la URL sin recargar (no queda en el historial).
 *
 * @param url - Href actual.
 * @returns Href sin el parámetro `token`.
 */
export const urlSinToken = (url: string): string => {
	const u = new URL(url);
	u.searchParams.delete('token');
	return u.toString();
}

/**
 * Decide si mostrar la tarjeta de enlace vencido: sin token o con error
 * de token del backend (inválido, vencido o reutilizado: mismo 400).
 *
 * @param token - Token ya leído de la URL.
 * @param errorToken - Si el último fallo fue por el token.
 * @returns `true` si corresponde la tarjeta con candado.
 */
export const esEnlaceVencido = (token: string, errorToken: boolean): boolean => {
	return token.length === 0 || errorToken;
}

/**
 * El código de error del backend habla del token (y no de la clave).
 *
 * @param code - `code` del error de la API.
 * @returns `true` si el fallo es del token.
 */
export const esErrorDeToken = (code: string | undefined): boolean => {
	if (!code) return true;
	return /token|enlace|expir|venc|usado|invalid/i.test(code);
}
