// TYPE: Functional
// ROLE: Endpoint WS GET /eventos (tiempo real bidireccional en JSON).
// RESPONSIBILITY: Sostener el canal propio por cookie con replay, latido y
// corte por logout, reusando el hub (publicar/suscribir/buffers). No usa
// defineEndpoint a propósito: un upgrade no es petición/respuesta.
// MAIN OPERATION: canalEventos monta el upgrade; cada socket habla JSON.

import { Hono, type Context } from 'hono';
import { upgradeWebSocket } from 'hono/bun';
import type { WSContext } from 'hono/ws';
import { requerirSesion, usuarioDe } from '../../../modules/auth/guard.ts';
import { vigenteDeFamilia } from '../../../modules/auth/services/tokens.ts';
import { perdidosDesde, suscribir } from '../../../modules/eventos/eventos.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract documents the channel (guards, codes, examples) even though
 * the upgrade itself is hand-written: same voices, same envelope.
 */
export const EventosContract = {
	path: '/eventos',
	method: 'GET',
	summary: 'Realtime channel over WebSocket (JSON frames).',
	tags: ['eventos'],
	guards: [requerirSesion],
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

const LATIDO_MS = 25_000;

/**
 * Per-connection handlers: the factory runs once per upgrade, so plain
 * closures hold the subscription and the heartbeat (no shared objects).
 */
const handlerOf = (c: Context) => {
	const me = usuarioDe(c);
	const desde = new URL(c.req.url).searchParams.get('desde');
	let desuscribir: (() => void) | null = null;
	let latido: ReturnType<typeof setInterval> | null = null;
	const limpiar = (): void => {
		if (latido) clearInterval(latido);
		latido = null;
		desuscribir?.();
		desuscribir = null;
	};
	return {
		// Replay without duplicating, then live subscription.
		onOpen(_e: Event, ws: WSContext) {
			for (const g of perdidosDesde(me.userId, desde)) {
				ws.send(JSON.stringify({ id: g.id, tipo: g.tipo, datos: g.datos ?? {} }));
			}
			try {
				desuscribir = suscribir(me.userId, (e) => {
					ws.send(JSON.stringify({ id: e.id, tipo: e.tipo, datos: e.datos ?? {} }));
				});
			} catch {
				ws.send(JSON.stringify({ tipo: 'error', datos: { message: 'Demasiadas conexiones' } }));
				ws.close(1013, 'Demasiadas conexiones');
				return;
			}
			// Heartbeat every 25s; each beat revalidates the family:
			// revoked (logout/close) warns over the channel and closes.
			latido = setInterval(() => {
				(me.familyId ? vigenteDeFamilia(me.familyId) : Promise.resolve(null))
					.then((vigente) => {
						if (!vigente) {
							ws.send(JSON.stringify({ tipo: 'error', datos: { message: 'Sesión cerrada' } }));
							ws.close(4401, 'Sesión cerrada');
							return;
						}
						ws.send(JSON.stringify({ tipo: 'ping', datos: {} }));
					})
					.catch(() => ws.close(1011, 'Error interno'));
			}, LATIDO_MS);
		},
		// Client frames: ping answers pong; the rest is reserved.
		onMessage(e: MessageEvent, ws: WSContext) {
			try {
				const msg = JSON.parse(String(e.data)) as { tipo?: unknown };
				if (msg.tipo === 'ping') ws.send(JSON.stringify({ tipo: 'pong', datos: {} }));
			} catch {
				// Non-JSON frames are ignored, never crash the socket.
			}
		},
		onClose() {
			limpiar();
		}
	};
};

const app = new Hono();

/**
 * Ready Hono app answering GET /eventos as WebSocket.
 * Frames are JSON text `{id?, tipo, datos}` (same payload SSE sent as data).
 * Query `?desde=<id>` replays what was missed (like Last-Event-ID).
 * Client frames are JSON too; `{tipo:'ping'}` answers `{tipo:'pong'}`.
 * Mount it with `app.route('/', canalEventos)`.
 * The upgrade handler carries Hono's ws output format: one cast for the whole
 * chain (guards keep their types; only the registration bends).
 */
export const canalEventos = app;
// The upgrade handler carries Hono's ws output format, so this registration
// bends once (documented): guards keep their types everywhere else.
(app.get as (path: string, ...handlers: never[]) => void).call(
	app,
	EventosContract.path,
	...([...EventosContract.guards, upgradeWebSocket(handlerOf)] as never[])
);
