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
/** Error inesperado con tono sobrio: sin tecnicismos, con voseo. */
export const ERROR_INESPERADO = 'No pudimos hacer eso. Reintentá.';
/** Código de verificación que no coincide. */
export const ERROR_CODE_INVALID = 'Código inválido';
/** Textos de cuenta: confirmaciones de baja. */
export const ERROR_DELETE_PASSWORD = 'Escribí tu clave para confirmar la baja';
export const ERROR_DELETE_CONFIRM = 'Escribí BAJA en mayúsculas para confirmar';
/** Textos de sesiones. */
export const ERROR_SESSION_CURRENT = 'Esa es tu sesión actual. Usá Cerrar sesión para salir.';
/** No se pudieron cerrar. */
export const ERROR_SESSIONS_CLOSE = 'No se pudieron cerrar las sesiones';
/** No se pudieron cargar. */
export const ERROR_SESSIONS_LOAD = 'No se pudieron cargar las sesiones.';
/** Textos de login. */
export const ERROR_LOGIN_IDENTIDAD = 'Completá tu identidad y tu contraseña.';
/** Términos cambiados. */
export const ERROR_LOGIN_TERMS = 'Cambiaron los términos: aceptalos para seguir.';
/** Límite de intentos. */
export const ERROR_LOGIN_LIMITE = 'Demasiados intentos. Esperá 4 minutos e intentá de nuevo.';
/** Cuenta suspendida. */
export const ERROR_LOGIN_SUSPENDED = 'Tu cuenta está suspendida.';
/** Falta verificación. */
export const ERROR_LOGIN_UNVERIFIED = 'Falta verificar tu email.';
/** Credenciales. */
export const ERROR_LOGIN_CREDENCIALES = 'Usuario o contraseña incorrectos.';
/** Textos de verificación. */
export const ERROR_VERIFY_VENCIDO = 'Ese código venció. Pedí uno nuevo.';
/** Límite de intentos. */
export const ERROR_VERIFY_LIMITE = 'Demasiados intentos. Esperá e intentá de nuevo.';
/** Largo del código. */
export const ERROR_VERIFY_SEIS = 'El código mide 6 dígitos.';
/** Código inválido. */
export const ERROR_VERIFY_INVALIDO = 'Ese código no es válido.';
/** Código inválido con intentos restantes. */
export const invalidCodeWith = (intentos: number | null): string =>
	intentos !== null ? `Ese código no es válido. Te quedan ${intentos} intentos.` : 'Ese código no es válido.';
/** Textos de grupos. */
export const ERROR_GROUP_NAME = 'Ponéle un nombre a tu grupo.';
export const ERROR_GROUP_SLUG = 'Ese @slug ya está ocupado. Probá con otro.';
export const slugOcupadoCon = (s: string): string => `Ese @slug ya está ocupado. Probá con @${s}.`;
/** Textos de directos: 403/404 y aviso en hilo. */
export const ERROR_DM_BLOCKED = 'No podés enviar mensajes a esta persona.';
export const ERROR_DM_NO_ACCOUNT = 'Esa cuenta no existe.';
/** Textos de admin. */
export const ERROR_ADMIN_REASON = 'Escribí el motivo: queda registrado en la auditoría.';
/** Texto de posta: verbo que no corresponde a la categoría. */
export const invalidVerbFor = (type: string): string => `«${type}» no vale para esta posta`;
/** Mensaje de error para login/registro según status; nunca incluye "Error 500". */
export const authErrorMessage = (status: number): string => {
	if (status === 429) return 'Demasiados intentos, esperá e intentá de nuevo.';
	if (status === 401) return 'No coincide. Revisá y probá de nuevo.';
	return ERROR_CARGA;
}
