// TYPE: Functional
// ROLE: Ruta SSE GET /eventos (solo eventos propios por cookie).
// RESPONSIBILITY: Sostener el canal SSE con latido, replay y límite.
// MAIN OPERATION: canal SSE autenticado; falla si sin sesión 401 o límite 429.

import { Hono } from 'hono';
import { streamSSE } from 'hono/streaming';
import { requerirSesion, usuarioDe } from '../auth/guard.ts';
import { formatoSSE, perdidosDesde, publicar, suscribir } from './eventos.ts';
import { vigenteDeFamilia } from '../auth/services/tokens.ts';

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
				// Latido cada 25s; el cierre lo detecta onAbort. Corte por logout:
				// cada latido revalida la familia; revocada (logout/cierre) → se
				// avisa por el canal y se cierra (CA-INFRA-07-03).
				while (!cerrado) {
					await stream.sleep(LATIDO_MS);
					if (cerrado) break;
					try {
						const vigente = me.familyId ? await vigenteDeFamilia(me.familyId) : null;
						if (!vigente) {
							await stream.writeSSE({ event: 'error', data: JSON.stringify({ message: 'Sesión cerrada' }) });
							break;
						}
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
