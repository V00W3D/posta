// TYPE: Functional
// ROLE: Tests del canal WS (socket real contra servidor vivo).
// RESPONSIBILITY: Probar upgrade con cookie, frames JSON, ping/pong y replay.
// MAIN OPERATION: bun test canal-ws (levanta Bun.serve en puerto efímero).

import { describe, expect, test } from 'bun:test';
import { createApp } from '../src/config/http.ts';
import { websocket } from 'hono/bun';
import { _resetEventos, publicar } from '../src/api/modules/eventos/hub.ts';
import { HAS_DB, registrar, loguear } from './helpers.ts';
import { closePool } from '../src/config/pgsql.ts';

const SOLO_DB = HAS_DB ? describe : describe.skip;

SOLO_DB('canal WS /eventos', () => {
	test('upgrade con cookie recibe frames JSON; ping responde pong', async () => {
		_resetEventos();
		const app = createApp();
		const server = Bun.serve({ port: 0, fetch: app.fetch, websocket });
		const base = `ws://127.0.0.1:${server.port}/eventos`;
		try {
			const u = await registrar(`ws${Math.random().toString(36).slice(2, 8)}`);
			const c = await loguear(u.username);
			const cookie = (c as unknown as { cookie: string }).cookie;
			const userId = (u as unknown as { user_id: string }).user_id;
			// Bun acepta `headers` en el cliente WS aunque sus tipos aún no lo declaren.
			const ws = new WebSocket(base, { headers: { cookie } } as unknown as string[]);
			const frames: string[] = [];
			ws.onmessage = (e) => {
				frames.push(String(e.data));
			};
			await new Promise((r) => setTimeout(r, 500));
			expect(ws.readyState).toBe(WebSocket.OPEN);
			await publicar(userId, { tipo: 'aviso', datos: { n: 1 } });
			await new Promise((r) => setTimeout(r, 300));
			const aviso = frames.map((f) => JSON.parse(f)).find((m) => m.tipo === 'aviso');
			expect(aviso).toMatchObject({ tipo: 'aviso', datos: { n: 1 } });
			expect(typeof aviso.id).toBe('number');
			ws.send(JSON.stringify({ tipo: 'ping' }));
			await new Promise((r) => setTimeout(r, 300));
			expect(frames.map((f) => JSON.parse(f)).some((m) => m.tipo === 'pong')).toBe(true);
			ws.close();
		} finally {
			server.stop();
			_resetEventos();
		}
	}, 15000);

	test('sin cookie el upgrade se rechaza', async () => {
		const app = createApp();
		const server = Bun.serve({ port: 0, fetch: app.fetch, websocket });
		try {
			let cerrado = false;
			const ws = new WebSocket(`ws://127.0.0.1:${server.port}/eventos`);
			ws.onclose = () => {
				cerrado = true;
			};
			ws.onerror = () => {};
			await new Promise((r) => setTimeout(r, 800));
			expect(ws.readyState).not.toBe(WebSocket.OPEN);
			expect(cerrado).toBe(true);
			ws.close();
		} finally {
			server.stop();
		}
	}, 15000);
});
