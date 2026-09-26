// TYPE: Functional
// ROLE: Cliente del tablero en vivo — WS de solo lectura con reconexión.
// RESPONSIBILITY: Suscribirse a /tablero/vivo y reemitir eventos del tablero.
// MAIN OPERATION: suscribirTablero(onEvento, onEstado).

import { BASE_URL } from '$lib/core/http';

/** Evento que emite el backend por el WS del tablero. */
export interface EventoTablero {
	tipo: 'movida' | 'creada' | 'resuelta' | 'borrada';
	id: string;
	x?: number;
	y?: number;
	/** Username de quien actuó; null/ausente → el frente muestra «Alguien». */
	actor?: string | null;
}

/** Presencia: cuántos vecinos miran el tablero (sin identidad). */
export interface EventoPresencia {
	tipo: 'presencia';
	n: number;
}

export type EventoVivo = EventoTablero | EventoPresencia;

/** Estado de la conexión, para el indicador sutil. */
export type EstadoVivo = 'en-vivo' | 'reconectando' | 'apagado';

/** Valida la forma mínima de un evento (el resto se ignora sin romper). */
export function esEventoTablero(v: unknown): v is EventoTablero {
	if (typeof v !== 'object' || v === null) return false;
	const o = v as Record<string, unknown>;
	if (typeof o['id'] !== 'string' || o['id'].length === 0) return false;
	if ('actor' in o && o['actor'] !== null && o['actor'] !== undefined && typeof o['actor'] !== 'string')
		return false;
	if (o['tipo'] === 'movida') return typeof o['x'] === 'number' && typeof o['y'] === 'number';
	return o['tipo'] === 'creada' || o['tipo'] === 'resuelta' || o['tipo'] === 'borrada';
}

/** Valida el mensaje de presencia (conteo sin identidad). */
export function esEventoPresencia(v: unknown): v is EventoPresencia {
	if (typeof v !== 'object' || v === null) return false;
	const o = v as Record<string, unknown>;
	return o['tipo'] === 'presencia' && typeof o['n'] === 'number' && o['n'] >= 0;
}

/** Parsea un mensaje del WS; devuelve null si no es un evento válido. */
export function parsearEventoTablero(raw: string): EventoVivo | null {
	try {
		const v: unknown = JSON.parse(raw);
		if (esEventoPresencia(v)) return v;
		return esEventoTablero(v) ? v : null;
	} catch {
		return null;
	}
}

/** Quién actuó, en rioplatense: username o «Alguien». */
export function nombreActor(actor: string | null | undefined): string {
	const a = (actor ?? '').trim();
	return a.length > 0 ? a : 'Alguien';
}

/** Frase rioplatense para la tira de actividad («Beto movió …»). */
export function textoActividad(ev: EventoTablero, titulo?: string): string {
	const quien = nombreActor(ev.actor);
	const que = titulo ? `«${titulo}»` : 'una posta';
	switch (ev.tipo) {
		case 'movida':
			return `${quien} movió ${que}`;
		case 'creada':
			return `${quien} publicó ${que}`;
		case 'resuelta':
			return `${quien} resolvió ${que}`;
		case 'borrada':
			return `${quien} borró ${que}`;
	}
}

/** Texto de presencia («3 vecinos mirando» / «solo vos»). */
export function textoPresencia(n: number): string {
	if (n <= 1) return 'solo vos';
	return `${n} vecinos mirando`;
}

/** Tope visible de la espera de reconexión (evita thundering herd eterno). */
export const TOPE_REINTENTO_MS = 30_000;

/** Espera de reconexión con jitter ±30%: base exponencial con tope 30s.
// `azar` es Math.random inyectable para tests; devuelve ms enteros. */
export function esperaReintento(intento: number, azar: () => number = Math.random): number {
	const base = Math.min(1000 * 2 ** Math.min(Math.max(intento, 1), 5), TOPE_REINTENTO_MS);
	const factor = 0.7 + 0.6 * Math.min(Math.max(azar(), 0), 1);
	return Math.round(base * factor);
}

function urlVivo(): string {
	const base = BASE_URL.replace(/^http/, 'ws');
	return `${base}/tablero/vivo`;
}

// Propósito: abre el WS con reconexión exponencial (hasta 30s) y heartbeat
// de 25s; si el WS falla, el llamador sigue con polling/manual (fallback
// silencioso). Devuelve función para cortar la conexión.
export function suscribirTablero(
	onEvento: (ev: EventoVivo) => void,
	onEstado?: (e: EstadoVivo) => void
): () => void {
	let ws: WebSocket | null = null;
	let cortado = false;
	let intentos = 0;
	let latido: ReturnType<typeof setInterval> | null = null;
	let reintento: ReturnType<typeof setTimeout> | null = null;

	function avisar(e: EstadoVivo): void {
		try {
			onEstado?.(e);
		} catch {
			// El indicador nunca rompe el tablero.
		}
	}

	function conectar(): void {
		if (cortado) return;
		if (intentos > 0) avisar('reconectando');
		let sock: WebSocket;
		try {
			sock = new WebSocket(urlVivo());
		} catch {
			agendarReintento();
			return;
		}
		ws = sock;
		sock.onopen = () => {
			intentos = 0;
			avisar('en-vivo');
			if (latido) clearInterval(latido);
			latido = setInterval(() => {
				if (sock.readyState === WebSocket.OPEN) {
					try {
						sock.send(JSON.stringify({ tipo: 'ping' }));
					} catch {
						// El próximo ciclo de reconexión lo levanta.
					}
				}
			}, 25_000);
		};
		sock.onmessage = (e: MessageEvent) => {
			const ev = typeof e.data === 'string' ? parsearEventoTablero(e.data) : null;
			if (!ev) return;
			try {
				onEvento(ev);
			} catch {
				// Un evento podrido no voltea la suscripción.
			}
		};
		sock.onclose = () => {
			if (latido) {
				clearInterval(latido);
				latido = null;
			}
			agendarReintento();
		};
		sock.onerror = () => {
			try {
				sock.close();
			} catch {
				// Ya se está cerrando; el onclose agenda el reintento.
			}
		};
	}

	function agendarReintento(): void {
		if (cortado) return;
		avisar('reconectando');
		intentos += 1;
		const espera = esperaReintento(intentos);
		if (reintento) clearTimeout(reintento);
		reintento = setTimeout(conectar, espera);
	}

	conectar();
	return () => {
		cortado = true;
		if (reintento) clearTimeout(reintento);
		if (latido) clearInterval(latido);
		try {
			ws?.close();
		} catch {
			// Cierre best-effort.
		}
		avisar('apagado');
	};
}
