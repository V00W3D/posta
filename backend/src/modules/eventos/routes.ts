// TYPE: Functional
// ROLE: Ruta SSE GET /eventos (solo eventos propios por cookie).
// RESPONSIBILITY: Sostener el canal SSE con latido, replay y límite.
// MAIN OPERATION: canal SSE autenticado; falla si sin sesión 401 o límite 429.

import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { requerirSesion, usuarioDe } from '../auth/guard.ts';
import { formatoSSE, perdidosDesde, publicar, suscribir } from './eventos.ts';

const LATIDO_MS = 25_000;

export function eventosRoutes(): Hono {
	const app = new Hono();
	app.get('/eventos', requerirSesion, (c) => {
		const me = usuarioDe(c);
		const lastId = c.req.header('last-event-id') ?? new URL(c.req.url).searchParams.get('lastEventId');
		return streamSSE(
			c,
			async (stream) => {
				// Replay sin duplicar: lo perdido desde el último id visto.
				for (const g of perdidosDesde(me.userId, lastId)) {
					await stream.writeSSE({ id: String(g.id), data: JSON.stringify({ tipo: g.tipo, datos: g.datos ?? {} }) });
				}
				let desuscribir: (() => void) | null = null;
				try {
					desuscribir = suscribir(me.userId, (e) => {
						void stream.writeSSE({ id: String(e.id), data: JSON.stringify({ tipo: e.tipo, datos: e.datos ?? {} }) });
					});
				} catch {
					await stream.writeSSE({ event: 'error', data: JSON.stringify({ message: 'Demasiadas conexiones' }) });
					stream.close();
					return;
				}
				let cerrado = false;
				stream.onAbort(() => {
					cerrado = true;
					desuscribir?.();
				});
				// Latido cada 25s; el cierre lo detecta onAbort (logout = cliente cierra).
				while (!cerrado) {
					await stream.sleep(LATIDO_MS);
					if (cerrado) break;
					try {
						await stream.writeSSE({ event: 'ping', data: '1' });
					} catch {
						break;
					}
				}
				desuscribir?.();
			},
			async (e, s) => {
				// Límite u otro error interno: se informa por el canal.
				await s.writeSSE({ event: 'error', data: String((e as Error)?.message ?? e) });
			}
		);
	});
	return app;
}

export { formatoSSE, publicar };
