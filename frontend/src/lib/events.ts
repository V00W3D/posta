/**
 * @module eventos
 * @description Cliente WS de /eventos con reconnect creciente y fallback a polling.
 * G4: una sola fuente (la DB vía HTTP) y un solo transporte (el WS, que solo
 * despierta). Tanto onEvento como onFallback llaman al mismo `actualizar` del
 * consumidor: el polling no es otro sistema, es la misma lectura sin aviso.
 */
import { browser } from '$app/environment';

/** Símbolo exportado `EventoRecibido`. */
export type EventoRecibido = {
	tipo: string;
	datos: Record<string, unknown>;
	id: string;
}

// D3: backoff de reconexión en ms (convención: temporal en ms con _MS o comentario).
const ESPERAS_MS = [1000, 2000, 5000, 10000, 30000];

/** ws(s):// del http(s):// base (mismo origen, la cookie viaja sola). */
const wsUrl = (base: string, desde: string | null): string => {
	const u = new URL('/eventos', base);
	u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
	if (desde) u.searchParams.set('desde', desde);
	return u.toString();
};

/** Símbolo exportado `EventosCliente`. */
export type EventosCliente = {
	conectar: (base: string) => void;
	cerrar: () => void;
	onEvento: (e: EventoRecibido) => void;
	onFallback: () => void;
};

/** Símbolo exportado `crearEventosCliente`. */
export const crearEventosCliente = (): EventosCliente => {
	let ws: WebSocket | null = null;
	let intento = 0;
	let ultimoId: string | null = null;
	let polling: ReturnType<typeof setInterval> | null = null;
	let cerrado = false;

	const cliente = {} as EventosCliente;
	cliente.onEvento = () => {};
	cliente.onFallback = () => {};

	const aPolling = (): void => {
		if (polling) return;
		polling = setInterval(() => cliente.onFallback(), 30_000);
		cliente.onFallback();
	};

	const reconectar = (base: string): void => {
		ws = null;
		if (cerrado) return;
		const espera = ESPERAS_MS[Math.min(intento, ESPERAS_MS.length - 1)] ?? 30000;
		intento++;
		if (intento >= 3) aPolling();
		setTimeout(() => {
			if (!cerrado) cliente.conectar(base);
		}, espera);
	};

	cliente.conectar = (base: string): void => {
		if (!browser || ws) return;
		cerrado = false;
		let sock: WebSocket;
		try {
			sock = new WebSocket(wsUrl(base, ultimoId));
		} catch {
			aPolling();
			return;
		}
		ws = sock;
		sock.onmessage = (ev: MessageEvent) => {
			intento = 0;
			try {
				const p = JSON.parse(String(ev.data)) as { id?: number; tipo: string; datos?: Record<string, unknown> };
				// Latido y errores del canal no son eventos de negocio.
				if (p.tipo === 'ping' || p.tipo === 'pong') return;
				if (p.tipo === 'error') {
					reconectar(base);
					return;
				}
				if (p.id != null) ultimoId = String(p.id);
				cliente.onEvento({ tipo: p.tipo, datos: p.datos ?? {}, id: ultimoId ?? '' });
			} catch {
				// Payload roto se ignora.
			}
		};
		sock.onclose = (ev: CloseEvent) => {
			ws = null;
			if (cerrado) return;
			// 4401 = sesión cerrada: no reconectar, la app hace logout.
			if (ev.code === 4401) {
				aPolling();
				return;
			}
			reconectar(base);
		};
		sock.onerror = () => {
			try {
				sock.close();
			} catch {
				// Cerrar nunca tira.
			}
		};
	};

	/** Corta el canal (logout): cierra el socket y el polling. */
	cliente.cerrar = (): void => {
		cerrado = true;
		try {
			ws?.close();
		} catch {
			// Cerrar nunca tira.
		}
		ws = null;
		if (polling) {
			clearInterval(polling);
			polling = null;
		}
		intento = 0;
	};

	return cliente;
};

/** Símbolo exportado `eventos`. */
export const eventos = crearEventosCliente();
