// TYPE: Functional
// ROLE: Aceptación POST-04 (detalle: 404 único, sesión, resuelta visible).
// RESPONSIBILITY: Probar los dos CA de la card contra la app real.
// MAIN OPERATION: cada test pega a GET /postas/:id.

import { describe, expect, test } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { HAS_DB, loguear, postaDe, registrar, req, sufijo } from './helpers.ts';

const db = HAS_DB ? describe : describe.skip;

function sinRequestId(b: unknown) {
	const c = structuredClone(b) as { error: Record<string, unknown> };
	delete c.error.request_id;
	return c;
}

db('POST-04 detalle', () => {
	test('CA-POST-04-01: borrada, vencida e inexistente dan el mismo 404', async () => {
		const s = sufijo();
		const autor = await registrar(`p04a${s}`);
		const cli = await loguear(autor.username);
		const idBorrada = await postaDe(cli);
		await cli.llamar(`/postas/${idBorrada}`, { method: 'DELETE' });
		const idVencida = await postaDe(cli);
		await orm().execute(sql`UPDATE postas SET expires_at = now() - INTERVAL '1 hour' WHERE id = ${idVencida}::uuid`);
		const b = await req(`/postas/${idBorrada}`);
		const v = await req(`/postas/${idVencida}`);
		const x = await req(`/postas/00000000-0000-0000-0000-000000000000`);
		expect(b.status).toBe(404);
		expect(v.status).toBe(404);
		expect(x.status).toBe(404);
		expect(sinRequestId(b.body)).toEqual(sinRequestId(x.body));
		expect(sinRequestId(v.body)).toEqual(sinRequestId(x.body));
	});

	test('CA-POST-04-02: sin sesión vacías, con sesión pobladas; resuelta visible', async () => {
		const s = sufijo();
		const autor = await registrar(`p04b${s}`);
		const cli = await loguear(autor.username);
		const id = await postaDe(cli, { extra: { regla_resolucion: 'fija' } });
		const otro = await registrar(`p04c${s}`);
		const vis = await loguear(otro.username);
		const pub = await req(`/postas/${id}`);
		expect(pub.status).toBe(200);
		expect((pub.body as { mis_adhesiones: unknown }).mis_adhesiones).toEqual([]);
		expect((pub.body as { guardada: boolean }).guardada).toBe(false);
		await vis.llamar(`/postas/${id}/adherir`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ tipo: 'me_sumo' })
		});
		await vis.llamar(`/postas/${id}/guardar`, { method: 'POST' });
		const con = await vis.llamar(`/postas/${id}`);
		expect(con.status).toBe(200);
		expect((con.body as { mis_adhesiones: string[] }).mis_adhesiones).toContain('me_sumo');
		expect((con.body as { guardada: boolean }).guardada).toBe(true);
		await cli.llamar(`/postas/${id}/resolver`, { method: 'PATCH' });
		const r2 = await req(`/postas/${id}`);
		expect(r2.status).toBe(200);
		expect((r2.body as { resolved: boolean }).resolved).toBe(true);
	});
});
