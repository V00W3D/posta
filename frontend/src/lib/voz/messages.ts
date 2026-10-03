// TYPE: Contract
// ROLE: Vocabulario único de voz rioplatense de la app
// RESPONSIBILITY: Textos fijos de vacíos y errores y su frontera de uso
// DEFINED: VACIOS, ERRORES fijos y helpers de mensaje de error
/** Catálogo único de mensajes (DIS-06). Ningún componente escribe errores a mano. */
export const VACIO_FEED = {
	titulo: 'Todavía no hay papelitos por acá',
	texto: '¿Publicás el primero?'
} as const;
/** Símbolo exportado `ERROR_RED`. */
export const ERROR_RED = 'Se cortó la conexión. Revisá tu internet y reintentá.';
/** Símbolo exportado `ERROR_CARGA`. */
export const ERROR_CARGA = 'No pudimos cargar esto';
/** Símbolo exportado `ERROR_ZONA_MAPA`. */
export const ERROR_ZONA_MAPA = 'No pudimos cargar esta zona';
/** Símbolo exportado `VACIO_404`. */
export const VACIO_404 = 'Este papelito ya no está clavado.';
/** Símbolo exportado `VACIOS`. */
export const VACIOS = {
	feed: VACIO_FEED,
	mapa: { titulo: 'Sin resultados', texto: 'No encontramos nada con eso. Probá con otra palabra.' },
	mensajes: { titulo: 'Todavía no hay mensajes', texto: 'Rompé el hielo y escribí el primero.' },
	avisos: { titulo: 'Todavía no tenés avisos', texto: 'Cuando alguien interactúe con tus postas, lo vas a ver acá.' },
	guardados: { titulo: 'Todavía no guardaste nada', texto: 'Tocá el marcador en una posta y la ves acá.' },
	privado: { titulo: 'Esto es privado', texto: 'No podés ver esto con tu cuenta actual.' }
} as const;
/** Símbolo exportado `KeyVacio`. */
export type KeyVacio = keyof typeof VACIOS;
/** Símbolo exportado `ERRORES`. */
export const ERRORES = { red: ERROR_RED, carga: ERROR_CARGA, zonaMapa: ERROR_ZONA_MAPA, noEncontrado: VACIO_404 } as const;
/** Error genérico de red del cliente HTTP: sin tecnicismos, con voseo. */
export const ERROR_SERVIDOR = 'No se pudo conectar con el servidor';
/**
 * Propósito: frasear cualquier fallo de acción con la voz de la app.
 * Decide el texto ("No se pudo <accion>") para que ningún componente
 * escriba el prefijo a mano; si la redacción cambia, cambia acá.
 * Si falla (acción vacía), devuelve el genérico de carga.
 */
/** Símbolo exportado `caida`. */
export const caida = (action: string): string => {
	const a = action.trim();
	if (!a) return ERROR_CARGA;
	return `No se pudo ${a}`;
}
/** Mensaje de error para login/registro según status; nunca incluye "Error 500". */
export const authErrorMessage = (status: number): string => {
	if (status === 429) return 'Demasiados intentos, esperá e intentá de nuevo.';
	if (status === 401) return 'No coincide. Revisá y probá de nuevo.';
	return ERROR_CARGA;
}
