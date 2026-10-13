// TYPE: Functional
// ROLE: Realtime socket: hub fan-out and WS endpoint.
// RESPONSIBILITY: Event hub with LISTEN/NOTIFY and bidirectional WS.
// DEFINES: ver marcadores por bloque.
import { pool } from '../../../db.ts';
import { Contract } from '../../contract.ts';
import { requireSession, userOf } from '../../middleware/auth.ts';
import { validInFamily } from '../auth/session.ts';
import { Context, Hono } from 'hono';
import { upgradeWebSocket } from 'hono/bun';
import { WSContext } from 'hono/ws';

// ── hub.ts:  Hub de eventos en tiempo real (WS) con fan-out local y LISTEN/NOTIFY. ──
/**
 * Evento del hub dirigido a un solo usuario (tipo + datos del frame WS).
 */
export type HubEvent = {
	type: string; // WIRE: clave JSON del frame WS/SSE, no renombrar.
	datos?: Record<string, unknown>; // WIRE: clave JSON del frame, no renombrar.
}

type StoredEvent = HubEvent & {
	id: number;
}

type Listener = (e: StoredEvent) => void;

// D3: conteos (eventos por usuario, conexiones por usuario), sin unidades.
const MAX_BUFFER = 50;
const MAX_CONEXIONES = 10;

const buffers = new Map<string, StoredEvent[]>();
const listeners = new Map<string, Set<Listener>>();
const seq = new Map<string, number>();
let listenStarted = false;

/** Suscribe un listener a los eventos propios; devuelve desuscribir. Límite 10 por usuario. */
export const subscribe = (userId: string, fn: Listener): (() => void) => {
	let set = listeners.get(userId);
	if (!set) {
		set = new Set();
		listeners.set(userId, set);
	}
	if (set.size >= MAX_CONEXIONES) throw new Error('Demasiadas conexiones');
	set.add(fn);
	return () => {
		set!.delete(fn);
		if (set!.size === 0) listeners.delete(userId);
	};
}

/** Entrega local a los suscriptos propios (aislamiento por user:<id>). */
const deliverLocal = (userId: string, e: StoredEvent): void => {
	for (const fn of listeners.get(userId) ?? []) {
		try {
			fn(e);
		} catch {
			// Un listener roto no corta a los demás.
		}
	}
}

/** Asegura el LISTEN de PG una vez por proceso (multi-instancia). Best-effort. */
const ensureListen = async (): Promise<void> => {
	if (listenStarted) return;
	listenStarted = true;
	try {
		const sql = pool();
		await sql`LISTEN posta_eventos`;
		// postgres.js emite notifications via sql.listen en versiones nuevas;
		// si no hay soporte, el fan-out local igual funciona en una instancia.
		const conNotify = sql as unknown as { listen?: (ch: string, cb: (p: string) => void) => Promise<void> };
		if (typeof conNotify.listen === 'function') {
			await conNotify.listen('posta_eventos', (payload: string) => {
				try {
					const m = JSON.parse(payload) as { userId: string; evento: StoredEvent };
					if (!m.userId || !m.evento) return;
					// Remoto: guarda en buffer y entrega solo si no está ya.
					const buf = buffers.get(m.userId) ?? [];
					if (!buf.some((g) => g.id === m.evento.id)) {
						buf.push(m.evento);
						while (buf.length > MAX_BUFFER) buf.shift();
						buffers.set(m.userId, buf);
						deliverLocal(m.userId, m.evento);
					}
				} catch {
					// Payload ajeno se ignora.
				}
			});
		}
	} catch {
		// Sin PG el hub local igual funciona (tests puros).
	}
}

/**
 * Publica un evento solo para ese usuario. Guarda en buffer (reconnect por
 * Last-Event-ID), entrega a suscriptos locales y propaga por NOTIFY.
 */
export const publish = async (userId: string, event: HubEvent): Promise<number> => {
	const id = (seq.get(userId) ?? 0) + 1;
	seq.set(userId, id);
	const g: StoredEvent = { ...event, id };
	const buf = buffers.get(userId) ?? [];
	buf.push(g);
	while (buf.length > MAX_BUFFER) buf.shift();
	buffers.set(userId, buf);
	deliverLocal(userId, g);
	// Multi-instancia: NOTIFY best-effort (nunca rompe la petición).
	try {
		await pool()`SELECT pg_notify('posta_eventos', ${JSON.stringify({ userId, evento: g })})`;
	} catch {
		// Sin PG o fallo de red: el local ya se entregó.
	}
	void ensureListen();
	return id;
}

/** Lo perdido desde lastId (exclusivo), sin duplicar; lastId inválido → todo el buffer. */
export const missedSince = (userId: string, lastId: string | null): StoredEvent[] => {
	const buf = buffers.get(userId) ?? [];
	if (!lastId) return [...buf];
	const n = Number(lastId);
	if (!Number.isFinite(n)) return [...buf];
	return buf.filter((g) => g.id > n);
}

// ── websocket.ts:  Endpoint WS GET /eventos (tiempo real bidireccional en JSON). ──
/**
 * The contract documents the channel (guards, codes, examples) even though
 * the upgrade itself is hand-written: same voices, same envelope.
 */
export const EventsContract = {
	path: '/eventos',
	method: 'GET',
	summary: 'Realtime channel over WebSocket (JSON frames).',
	tags: ['eventos'], // WIRE: tag OpenAPI público, no renombrar.
	guards: [requireSession],
	I: [],
	outcomes: {
		101: 'Protocolo cambiado',
		429: 'Demasiadas conexiones'
	},
	examples: [
		{
			title: 'aviso propio',
			answers: { id: 7, tipo: 'aviso', datos: {} },
		}
	]
} satisfies Contract;

const HEARTBEAT_MS = 25_000;

/**
 * Per-connection handlers: the factory runs once per upgrade, so plain
 * closures hold the subscription and the heartbeat (no shared objects).
 */
const handlerFor = (c: Context) => {
	const me = userOf(c);
	const desde = new URL(c.req.url).searchParams.get('desde'); // WIRE: query param público, no renombrar.
	let unsubscribe: (() => void) | null = null;
	let heartbeat: ReturnType<typeof setInterval> | null = null;
	const clear = (): void => {
		if (heartbeat) clearInterval(heartbeat);
		heartbeat = null;
		unsubscribe?.();
		unsubscribe = null;
	};
	return {
		// Replay without duplicating, then live subscription.
		onOpen(_e: Event, ws: WSContext) {
			for (const g of missedSince(me.userId, desde)) {
				ws.send(JSON.stringify({ id: g.id, tipo: g.type, datos: g.datos ?? {} }));
			}
			try {
				unsubscribe = subscribe(me.userId, (e) => {
					ws.send(JSON.stringify({ id: e.id, tipo: e.type, datos: e.datos ?? {} }));
				});
			} catch {
				ws.send(JSON.stringify({ tipo: 'error', datos: { message: 'Demasiadas conexiones' } }));
				ws.close(1013, 'Demasiadas conexiones');
				return;
			}
			// Heartbeat every 25s; each beat revalidates the family:
			// revoked (logout/close) warns over the channel and closes.
			heartbeat = setInterval(() => {
				(me.familyId ? validInFamily(me.familyId) : Promise.resolve(null))
					.then((vigente) => {
						if (!vigente) {
							ws.send(JSON.stringify({ tipo: 'error', datos: { message: 'Sesión cerrada' } }));
							ws.close(4401, 'Sesión cerrada');
							return;
						}
						ws.send(JSON.stringify({ tipo: 'ping', datos: {} }));
					})
					.catch(() => ws.close(1011, 'Error interno'));
			}, HEARTBEAT_MS);
		},
		// Client frames: ping answers pong; the rest is reserved.
		onMessage: (e: MessageEvent, ws: WSContext) => {
			try {
				const msg = JSON.parse(String(e.data)) as { tipo?: unknown };
				if (msg.tipo === 'ping') ws.send(JSON.stringify({ tipo: 'pong', datos: {} }));
			} catch {
				// Non-JSON frames are ignored, never crash the socket.
			}
		},
		onClose: () => {
			clear();
		}
	};
};

const app = new Hono();

/**
 * Ready Hono app answering GET /eventos as WebSocket.
 * Frames are JSON text `{id?, tipo, datos}` (same payload SSE sent as data).
 * Query `?desde=<id>` replays what was missed (like Last-Event-ID).
 * Client frames are JSON too; `{ tipo:'ping'}` answers `{ tipo:'pong'}`.
 * Mount it with `app.route('/', canalEventos)`.
 * The upgrade handler carries Hono's ws output format: one cast for the whole
 * chain (guards keep their types; only the registration bends).
 */
/** Símbolo exportado `eventChannel`. */
export const eventChannel = app;
// The upgrade handler carries Hono's ws output format, so this registration
// bends once (documented): guards keep their types everywhere else.
(app.get as (path: string, ...handlers: never[]) => void).call(
	app,
	EventsContract.path,
	...([...(EventsContract.guards ?? []), upgradeWebSocket(handlerFor)] as never[])
);
