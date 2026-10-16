// TYPE: Functional
// ROLE: Canal público /vivo (anuncios del feed sin sesión).
// RESPONSIBILITY: Un solo WS por pestaña con reconnect y aviso a suscriptos.
// DEFINED: vivo.
import { browser } from '$app/environment';

/** Anuncio del carril público (misma forma que el frame del hub). */
export type AnuncioRecibido = {
	tipo: string;
	datos: Record<string, unknown>;
	id: number;
};

// D3: backoff en ms (igual que eventos: temporal con _MS).
const ESPERAS_MS = [1000, 2000, 5000, 10000, 30000];

/** Símbolo exportado `VivoClient`. */
export type VivoClient = {
	conectar: (base: string) => void;
	close: () => void;
	subscribe: (fn: (e: AnuncioRecibido) => void) => () => void;
};

/** wss:// del https:// base (misma máquina que la app). */
const vivoUrl = (base: string): string => {
	const u = new URL('/vivo', base);
	u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
	return u.toString();
}

/**
 * Cliente mínimo del carril público (sin auth, sin fallback interno:
 * el consumidor conserva su sondeo).
 * @returns Cliente con conectar/close/subscribe.
 */
/** Símbolo exportado `createVivoClient`. */
export const createVivoClient = (): VivoClient => {
	let ws: WebSocket | null = null;
	let attempt = 0;
	let cerrado = false;
	const listeners = new Set<(e: AnuncioRecibido) => void>();

	const emitAll = (e: AnuncioRecibido): void => {
		for (const fn of listeners) {
			try {
				fn(e);
			} catch {
				// Un oyente roto no corta a los demás.
			}
		}
	}

	const cliente = {} as VivoClient;
	cliente.subscribe = (fn) => {
		listeners.add(fn);
		return () => {
			listeners.delete(fn);
		};
	};

	cliente.conectar = (base: string): void => {
		if (!browser || cerrado) return;
		try {
			ws = new WebSocket(vivoUrl(base));
		} catch {
			retry(base);
			return;
		}
		ws.onopen = () => {
			attempt = 0;
		};
		ws.onmessage = (ev) => {
			try {
				const m = JSON.parse(String(ev.data)) as { tipo?: unknown; datos?: unknown; id?: unknown };
				if (typeof m.tipo !== 'string') return;
				if (m.tipo === 'ping') {
					ws?.send(JSON.stringify({ tipo: 'pong' }));
					return;
				}
				emitAll({
					tipo: m.tipo,
					datos: (m.datos ?? {}) as Record<string, unknown>,
					id: typeof m.id === 'number' ? m.id : 0
				});
			} catch {
				// Frames ajenos se ignoran, nunca rompen el vivo.
			}
		};
		ws.onclose = () => {
			ws = null;
			retry(base);
		};
		ws.onerror = () => {
			try {
				ws?.close();
			} catch {
				// Cerrar dos veces no falla.
			}
		};
	};

	const retry = (base: string): void => {
		if (cerrado) return;
		const espera = ESPERAS_MS[Math.min(attempt, ESPERAS_MS.length - 1)] ?? 30_000;
		attempt += 1;
		setTimeout(() => {
			if (!cerrado) cliente.conectar(base);
		}, espera);
	};

	cliente.close = (): void => {
		cerrado = true;
		try {
			ws?.close();
		} catch {
			// Ya cerrado: nada que hacer.
		}
		ws = null;
	};

	return cliente;
}

/** Instancia compartida (un solo WS público por pestaña). */
export const vivo: VivoClient = createVivoClient();
