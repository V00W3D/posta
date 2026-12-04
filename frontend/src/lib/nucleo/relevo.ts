// TYPE: Functional
// ROLE: Relevo del enlace de verificación entre pestañas.
// RESPONSIBILITY: Que el correo se confirme en la pestaña de Posta ya abierta y
//                 que la pestaña recién abierta se cierre sola.
// MAIN OPERATION: pedirRelevo(token) pregunta si hay otra pestaña; atenderRelevo
//                 la respuesta que confirma y avisa cuándo terminó.
const CANAL = 'posta-verificar';

/** Mensaje que pide a la pestaña original que confirme el token. */
type Pedido = { tipo: 'verificar'; token: string };
/** Respuesta de la pestaña original cuando ya lo confirmó. */
type Acuse = { tipo: 'tomado' };

/** Espera máxima a que otra pestaña conteste (ms). */
const ESPERA_MS = 800;

/** Pide a otra pestaña que confirme el token (true si la otra lo tomó). */
export const pedirRelevo = (token: string): Promise<boolean> =>
	new Promise((resolver) => {
		if (typeof BroadcastChannel === 'undefined') return resolver(false);
		const canal = new BroadcastChannel(CANAL);
		const espera = setTimeout(() => {
			canal.close();
			resolver(false);
		}, ESPERA_MS);
		canal.onmessage = (evento: MessageEvent<Acuse>) => {
			if (evento.data?.tipo !== 'tomado') return;
			clearTimeout(espera);
			canal.close();
			resolver(true);
		};
		canal.postMessage({ tipo: 'verificar', token } satisfies Pedido);
	});

/** Atiende pedidos de relevo en esta pestaña; devuelve el corte. */
export const atenderRelevo = (confirmar: (token: string) => Promise<void>): (() => void) => {
	if (typeof BroadcastChannel === 'undefined') return () => {};
	const canal = new BroadcastChannel(CANAL);
	canal.onmessage = async (evento: MessageEvent<Pedido>) => {
		const pedido = evento.data;
		if (pedido?.tipo !== 'verificar' || !pedido.token) return;
		try {
			await confirmar(pedido.token);
		} finally {
			canal.postMessage({ tipo: 'tomado' } satisfies Acuse);
		}
	};
	return () => canal.close();
};

/** Pide cerrar esta pestaña (los navegadores sólo dejan si la abrió un script). */
export const intentarCierre = (): void => {
	try {
		window.close();
	} catch {
		/* el navegador no permite cerrar: la página muestra el éxito */
	}
};
