// TYPE: Functional
// ROLE: Aviso de correo verificado entre pestañas.
// RESPONSIBILITY: Después de que una pestaña confirma el enlace del correo,
//                 enterar a las demás para que refresquen la sesión.
// MAIN OPERATION: avisarVerificado() emite el aviso; alConfirmar(callback)
//                 escucha y devuelve el corte.
//
// El aviso va SIEMPRE después del éxito y nunca decide nada: cada pestaña
// confirma por su cuenta. Antes era al revés —la pestaña nueva le pedía a otra
// que confirmara y después se cerraba sola—, y cuando la otra no tenía sesión
// el correo quedaba sin verificar mientras la ventana desaparecía.
const CANAL = 'posta-verificado';

/** Aviso de que un enlace de verificación ya se consumió. */
type Aviso = { tipo: 'verificado' };

/** Entera a las demás pestañas de que el correo quedó confirmado. */
export const avisarVerificado = (): void => {
	if (typeof BroadcastChannel === 'undefined') return;
	const canal = new BroadcastChannel(CANAL);
	canal.postMessage({ tipo: 'verificado' } satisfies Aviso);
	canal.close();
};

/** Escucha el aviso en esta pestaña; devuelve la función para cortar. */
export const alConfirmar = (alConfirmar: () => void): (() => void) => {
	if (typeof BroadcastChannel === 'undefined') return () => {};
	const canal = new BroadcastChannel(CANAL);
	canal.onmessage = (evento: MessageEvent<Aviso>) => {
		if (evento.data?.tipo === 'verificado') alConfirmar();
	};
	return () => canal.close();
};
