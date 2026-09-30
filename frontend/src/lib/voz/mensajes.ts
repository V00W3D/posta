// TYPE: Contract
// ROLE: Vocabulario único de voz rioplatense de la app
// RESPONSIBILITY: Textos fijos de vacíos y errores y su frontera de uso
// DEFINED: VACIOS, ERRORES fijos y helpers de mensaje de error
/** Catálogo único de mensajes (DIS-06). Ningún componente escribe errores a mano. */
export const VACIO_FEED = {
	titulo: 'Todavía no hay papelitos por acá',
	texto: '¿Publicás el primero?'
} as const;
export const ERROR_RED = 'Se cortó la conexión. Revisá tu internet y reintentá.';
export const ERROR_CARGA = 'No pudimos cargar esto';
export const VACIO_404 = 'Este papelito ya no está clavado.';
export const VACIOS = {
	feed: VACIO_FEED,
	mapa: { titulo: 'Sin resultados', texto: 'No encontramos nada con eso. Probá con otra palabra.' },
	mensajes: { titulo: 'Todavía no hay mensajes', texto: 'Rompé el hielo y escribí el primero.' },
	avisos: { titulo: 'Todavía no tenés avisos', texto: 'Cuando alguien interactúe con tus postas, lo vas a ver acá.' },
	guardados: { titulo: 'Todavía no guardaste nada', texto: 'Tocá el marcador en una posta y la ves acá.' },
	privado: { titulo: 'Esto es privado', texto: 'No podés ver esto con tu cuenta actual.' }
} as const;
export type ClaveVacio = keyof typeof VACIOS;
export const ERRORES = { red: ERROR_RED, carga: ERROR_CARGA, noEncontrado: VACIO_404 } as const;
/** Mensaje de error para login/registro según status; nunca incluye "Error 500". */
export function mensajeErrorAuth(status: number): string {
	if (status === 429) return 'Demasiados intentos, esperá e intentá de nuevo.';
	if (status === 401) return 'No coincide. Revisá y probá de nuevo.';
	return ERROR_CARGA;
}
