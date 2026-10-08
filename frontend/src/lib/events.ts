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
	subscribe: (fn: (e: EventoRecibido) => void) => () => void;
	subscribeFallback: (fn: () => void) => () => void;
};

/** Símbolo exportado `crearEventosCliente`. */
export const crearEventosCliente = (): EventosCliente => {
	let ws: WebSocket | null = null;
	let intento = 0;
	let ultimoId: string | null = null;
	let polling: ReturnType<typeof setInterval> | null = null;
	let cerrado = false;

	const cliente = {} as EventosCliente;
	// Varios consumidores por pestaña (campana, lista de avisos, chat):
	// el último que asignaba un callback pisaba a los demás. Fan-out real.
	const oyentes = new Set<(e: EventoRecibido) => void>();
	const notificationsFallback = new Set<() => void>();
	cliente.subscribe = (fn) => {
		oyentes.add(fn);
		return () => {
			oyentes.delete(fn);
		};
	};
	cliente.subscribeFallback = (fn) => {
		notificationsFallback.add(fn);
		return () => {
			notificationsFallback.delete(fn);
		};
	};

	const aPolling = (): void => {
		if (polling) return;
		polling = setInterval(() => {
			for (const fn of notificationsFallback) fn();
		}, 30_000);
		for (const fn of notificationsFallback) fn();
	};

	const reconectar = (base: string): void => {
		ws = null;
		if (cerrado) return;
		// Si el sondeo ya cubre, reintentar el vivo despacio: los reintentos
		// agresivos saturaron el hub (1013) y espamearon el log del backend.
		if (polling) {
			setTimeout(() => {
				if (!cerrado) cliente.conectar(base);
			}, 60_000);
			return;
		}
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
				const sal = { tipo: p.tipo, datos: p.datos ?? {}, id: ultimoId ?? '' };
				for (const fn of oyentes) fn(sal);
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
