// TYPE: Functional
// ROLE: Aceptación POST-02 (detalle 1 vista por visitante cada 24h).
// RESPONSIBILITY: Probar recargas, autor, 404 único y campos sin sesión.
// MAIN OPERATION: cada test pega a GET /postas/:id contra la app real.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, req, sufijo } from './helpers.ts';

const db = HAS_DB ? describe : describe.skip;

db('POST-02 detalle', () => {
	test('5 recargas del mismo visitante cuentan 1 vista', async () => {
		const s = sufijo();
		const autor = await registrar(`detv${s}`);
		const cli = await loguear(autor.username);
		const id = await postaDe(cli);
		const otro = await registrar(`detw${s}`);
		const vis = await loguear(otro.username);
		let vistas = 0;
		for (let i = 0; i < 5; i++) {
			const r = await vis.llamar(`/postas/${id}`);
			expect(r.status).toBe(200);
			vistas = (r.body as { vistas: number }).vistas;
		}
		expect(vistas).toBe(1);
	});

	test('el autor no suma vistas', async () => {
		const s = sufijo();
		const autor = await registrar(`deta${s}`);
		const cli = await loguear(autor.username);
		const id = await postaDe(cli);
		for (let i = 0; i < 3; i++) {
			const r = await cli.llamar(`/postas/${id}`);
			expect(r.status).toBe(200);
			expect((r.body as { vistas: number }).vistas).toBe(0);
		}
	});

	test('borrada, vencida/inexistente dan el mismo 404', async () => {
		const s = sufijo();
		const autor = await registrar(`detb${s}`);
		const cli = await loguear(autor.username);
		const id = await postaDe(cli);
		await cli.llamar(`/postas/${id}`, { method: 'DELETE' });
		const b = await req(`/postas/${id}`);
		const x = await req(`/postas/00000000-0000-0000-0000-000000000000`);
		expect(b.status).toBe(404);
		expect(x.status).toBe(404);
		const sinId = (b: unknown) => {
			const c = structuredClone(b) as { error: Record<string, unknown> };
			delete c.error.request_id;
			return c;
		};
		expect(sinId(b.body)).toEqual(sinId(x.body));
	});

	test('sin sesión mis_adhesiones vacío y guardada false; resuelta visible marcada', async () => {
		const s = sufijo();
		const autor = await registrar(`detr${s}`);
		const cli = await loguear(autor.username);
		const id = await postaDe(cli, { extra: { regla_resolucion: 'fija' } });
		const pub = await req(`/postas/${id}`);
		expect(pub.status).toBe(200);
		expect((pub.body as { mis_adhesiones: unknown[] }).mis_adhesiones).toEqual([]);
		expect((pub.body as { guardada: boolean }).guardada).toBe(false);
		await cli.llamar(`/postas/${id}/resolver`, { method: 'PATCH' });
		const r2 = await req(`/postas/${id}`);
		expect(r2.status).toBe(200);
		expect((r2.body as { resolved: boolean }).resolved).toBe(true);
	});
});
