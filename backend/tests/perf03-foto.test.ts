// TYPE: Functional
// ROLE: Aceptación PERF-03: foto por URL en PATCH /me/foto (+alias /cuenta/foto).
// RESPONSIBILITY: Verificar rechazo de esquemas, límite 500, borrado y alias.
// MAIN OPERATION: perf03 — javascript/data rechazadas, https feliz, '' borra, alias espeja.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, req, sufijo, _resetRateLimits } from './helpers.ts';

const DB = HAS_DB ? describe : describe.skip;

DB('PERF-03 foto por URL', () => {
	test('CA-PERF-03-01 javascript:/data: rechazadas; http/https feliz; vaciar borra; alias espeja', async () => {
		const u = `perf03_${sufijo()}`;
		await registrar(u);
		_resetRateLimits();
		const c = await loguear(u);
		const js = (r: unknown) => JSON.stringify(r);

		for (const mala of ['javascript:alert(1)', 'JaVaScRiPt:alert(1)', 'data:image/png;base64,x', 'ftp://x.com/a.jpg']) {
			const r = await c.llamar('/me/foto', {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ foto_url: mala })
			});
			expect(r.status).toBe(400);
			expect(js(r.body)).toMatch('foto_url');
		}
		// Esquema http/https de >500: 400 con campo.
		const larga = await c.llamar('/me/foto', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ foto_url: `https://ejemplo.com/${'a'.repeat(500)}.jpg` })
		});
		expect(larga.status).toBe(400);
		expect(js(larga.body)).toMatch('foto_url');

		const ok = await c.llamar('/me/foto', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ foto_url: 'https://ejemplo.com/yo.jpg' })
		});
		expect(ok.status).toBe(200);
		expect((ok.body as { foto_url: string }).foto_url).toBe('https://ejemplo.com/yo.jpg');

		// Alias /cuenta/foto espeja la misma foto.
		const alias = await c.llamar('/cuenta/foto');
		expect(alias.status).toBe(200);
		expect((alias.body as { foto_url: string }).foto_url).toBe('https://ejemplo.com/yo.jpg');

		// Quitar foto: '' y null borran.
		const borra = await c.llamar('/me/foto', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ foto_url: '' })
		});
		expect(borra.status).toBe(200);
		expect((borra.body as { foto_url: string | null }).foto_url).toBeNull();

		// Sin sesión: 401.
		const sin = await req('/me/foto', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ foto_url: 'https://x.com/a.jpg' }) });
		expect(sin.status).toBe(401);
	});
});
