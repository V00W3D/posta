/**
 * @module eventos
 * @description Cliente SSE de /eventos con reconnect creciente y fallback a polling.
 */
import { browser } from '$app/environment';

export interface EventoRecibido {
	tipo: string;
	datos: Record<string, unknown>;
	id: string;
}

const ESPERAS = [1000, 2000, 5000, 10000, 30000];

export class EventosCliente {
	private src: EventSource | null = null;
	private intento = 0;
	private ultimoId: string | null = null;
	private polling: ReturnType<typeof setInterval> | null = null;
	private cerrado = false;
	onEvento: (e: EventoRecibido) => void = () => {};
	onFallback: () => void = () => {};

	conectar(base: string): void {
		if (!browser || this.src) return;
		this.cerrado = false;
		const url = this.ultimoId ? `${base}/eventos?lastEventId=${encodeURIComponent(this.ultimoId)}` : `${base}/eventos`;
		try {
			this.src = new EventSource(url, { withCredentials: true });
		} catch {
			this.aPolling();
			return;
		}
		this.src.onmessage = (ev: MessageEvent) => {
			this.intento = 0;
			if (ev.lastEventId) this.ultimoId = ev.lastEventId;
			try {
				const p = JSON.parse(ev.data) as { tipo: string; datos?: Record<string, unknown> };
				this.onEvento({ tipo: p.tipo, datos: p.datos ?? {}, id: ev.lastEventId });
			} catch {
				// Payload roto se ignora.
			}
		};
		this.src.onerror = () => {
			this.cerrarFuente();
			if (this.cerrado) return;
			const espera = ESPERAS[Math.min(this.intento, ESPERAS.length - 1)] ?? 30000;
			this.intento++;
			if (this.intento >= 3) this.aPolling();
			setTimeout(() => {
				if (!this.cerrado) this.conectar(base);
			}, espera);
		};
	}

	private cerrarFuente(): void {
		try {
			this.src?.close();
		} catch {
			// Cerrar nunca tira.
		}
		this.src = null;
	}

	private aPolling(): void {
		if (this.polling) return;
		this.polling = setInterval(() => this.onFallback(), 30_000);
		this.onFallback();
	}

	/** Corta el canal (logout): cierra SSE y polling. */
	cerrar(): void {
		this.cerrado = true;
		this.cerrarFuente();
		if (this.polling) {
			clearInterval(this.polling);
			this.polling = null;
		}
		this.intento = 0;
	}
}

export const eventos = new EventosCliente();
