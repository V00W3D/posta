/**
 * @module eventos
 * @description Cliente WS de /eventos con reconnect creciente y fallback a polling.
 */
import { browser } from '$app/environment';

export interface EventoRecibido {
	tipo: string;
	datos: Record<string, unknown>;
	id: string;
}

const ESPERAS = [1000, 2000, 5000, 10000, 30000];

/** ws(s):// del http(s):// base (mismo origen, la cookie viaja sola). */
const wsUrl = (base: string, desde: string | null): string => {
	const u = new URL('/eventos', base);
	u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
	if (desde) u.searchParams.set('desde', desde);
	return u.toString();
};

export class EventosCliente {
	private ws: WebSocket | null = null;
	private intento = 0;
	private ultimoId: string | null = null;
	private polling: ReturnType<typeof setInterval> | null = null;
	private cerrado = false;
	onEvento: (e: EventoRecibido) => void = () => {};
	onFallback: () => void = () => {};

	conectar(base: string): void {
		if (!browser || this.ws) return;
		this.cerrado = false;
		let sock: WebSocket;
		try {
			sock = new WebSocket(wsUrl(base, this.ultimoId));
		} catch {
			this.aPolling();
			return;
		}
		this.ws = sock;
		sock.onmessage = (ev: MessageEvent) => {
			this.intento = 0;
			try {
				const p = JSON.parse(String(ev.data)) as { id?: number; tipo: string; datos?: Record<string, unknown> };
				// Latido y errores del canal no son eventos de negocio.
				if (p.tipo === 'ping' || p.tipo === 'pong') return;
				if (p.tipo === 'error') {
					this.reconectar(base);
					return;
				}
				if (p.id != null) this.ultimoId = String(p.id);
				this.onEvento({ tipo: p.tipo, datos: p.datos ?? {}, id: this.ultimoId ?? '' });
			} catch {
				// Payload roto se ignora.
			}
		};
		sock.onclose = (ev: CloseEvent) => {
			this.ws = null;
			if (this.cerrado) return;
			// 4401 = sesión cerrada: no reconectar, la app hace logout.
			if (ev.code === 4401) {
				this.aPolling();
				return;
			}
			this.reconectar(base);
		};
		sock.onerror = () => {
			try {
				sock.close();
			} catch {
				// Cerrar nunca tira.
			}
		};
	}

	private reconectar(base: string): void {
		this.ws = null;
		if (this.cerrado) return;
		const espera = ESPERAS[Math.min(this.intento, ESPERAS.length - 1)] ?? 30000;
		this.intento++;
		if (this.intento >= 3) this.aPolling();
		setTimeout(() => {
			if (!this.cerrado) this.conectar(base);
		}, espera);
	}

	private aPolling(): void {
		if (this.polling) return;
		this.polling = setInterval(() => this.onFallback(), 30_000);
		this.onFallback();
	}

	/** Corta el canal (logout): cierra el socket y el polling. */
	cerrar(): void {
		this.cerrado = true;
		try {
			this.ws?.close();
		} catch {
			// Cerrar nunca tira.
		}
		this.ws = null;
		if (this.polling) {
			clearInterval(this.polling);
			this.polling = null;
		}
		this.intento = 0;
	}
}

export const eventos = new EventosCliente();
