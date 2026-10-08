// TYPE: Functional
// ROLE: Endpoint WS GET /eventos (tiempo real bidireccional en JSON).
// RESPONSIBILITY: Sostener el canal propio por cookie con replay, latido y
// corte por logout, reusando el hub (publicar/suscribir/buffers). No usa
// defineEndpoint a propósito: un upgrade no es petición/respuesta.
// MAIN OPERATION: canalEventos monta el upgrade; cada socket habla JSON.

import { Hono, type Context } from 'hono';
import { upgradeWebSocket } from 'hono/bun';
import type { WSContext } from 'hono/ws';
import { requireSession, userOf } from '../../middleware/auth.ts';
import { validInFamily } from '../auth/tokens.ts';
import { missedSince, subscribe } from '../../../api/modules/events/hub.ts';
import type { Contract } from '../../contract.ts';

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
		401: 'Sin sesión',
		429: 'Demasiadas conexiones'
	},
	examples: [
		{
			title: 'aviso propio',
			answers: { id: 7, tipo: 'aviso', datos: {} },
			code: 101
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
	...([...EventsContract.guards, upgradeWebSocket(handlerFor)] as never[])
);
