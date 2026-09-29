// FUND-08: interacciones unificadas (contratos con DB real, skip sin TEST_PG_DB).
// TYPE: Functional — tests de idempotencia, conteos, único por tipo y tipos a futuro.
import { describe, test, expect, beforeAll } from 'bun:test';
import { req, HAS_DB, sufijo, registrar, loguear, postaDe } from './helpers.ts';
import { interactuar, desinteractuar, conteosDe, tipoReaccion } from '../src/modules/postas/services/interacciones.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('interacciones unificadas (db)', () => {
	let cookie = '';
	let cookie2 = '';
	let userId = '';
	let postaId = '';
	const U = `inter_${suf}`;
	const U2 = `inter2_${suf}`;
	gate('register ×2 + publica', async () => {
		await registrar(U);
		await registrar(U2);
		const c1 = await loguear(U);
		const c2 = await loguear(U2);
		cookie = c1.cookie;
		cookie2 = c2.cookie;
		userId = c1.user_id;
		postaId = await postaDe(c1, { titulo: `Inter ${suf}` });
		void c2;
	});
	gate('guardar idempotente 201/200 y quitar 204/204', async () => {
		const auth = { cookie };
		const g1 = await req(`/postas/${postaId}/guardar`, { method: 'POST', headers: auth });
		expect(g1.status).toBe(201);
		const g2 = await req(`/postas/${postaId}/guardar`, { method: 'POST', headers: auth });
		expect(g2.status).toBe(200);
		expect(g2.body).toEqual({ guardada: true });
		const q1 = await req(`/postas/${postaId}/guardar`, { method: 'DELETE', headers: auth });
		expect(q1.status).toBe(204);
		const q2 = await req(`/postas/${postaId}/guardar`, { method: 'DELETE', headers: auth });
		expect(q2.status).toBe(204);
		// re-guarda para los conteos
		const g3 = await req(`/postas/${postaId}/guardar`, { method: 'POST', headers: auth });
		expect(g3.status).toBe(201);
	});
	gate('adherir idempotente y único por tipo', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const a1 = await req(`/postas/${postaId}/adherir`, {
			method: 'POST',
			headers: auth,
			body: JSON.stringify({ tipo: 'me_sumo' })
		});
		expect(a1.status).toBe(201);
		const a2 = await req(`/postas/${postaId}/adherir`, {
			method: 'POST',
			headers: auth,
			body: JSON.stringify({ tipo: 'me_sumo' })
		});
		expect(a2.status).toBe(200);
		// otro tipo convive; el mismo tipo no duplica
		const a3 = await req(`/postas/${postaId}/adherir`, {
			method: 'POST',
			headers: auth,
			body: JSON.stringify({ tipo: 'difundir' })
		});
		expect(a3.status).toBe(201);
		const auth2 = { 'content-type': 'application/json', cookie: cookie2 };
		await req(`/postas/${postaId}/adherir`, {
			method: 'POST',
			headers: auth2,
			body: JSON.stringify({ tipo: 'me_sumo' })
		});
		const f = await req(`/feed?limit=50`, { headers: { cookie } });
		const item = (f.body as Array<Record<string, unknown>>).find((i) => i['id'] === postaId) as Record<string, unknown>;
		expect(item).toBeTruthy();
		expect((item['adhesiones'] as Record<string, number>)['me_sumo']).toBe(2);
		expect((item['adhesiones'] as Record<string, number>)['difundir']).toBe(1);
		expect(item['mis_adhesiones']).toContain('me_sumo');
		expect(item['guardada']).toBe(true);
		expect(item['n_guardados']).toBe(1);
	});
	gate('reaccionar es un tipo a futuro (servicio, sin HTTP)', async () => {
		const nuevo = await interactuar(postaId, userId, tipoReaccion('fuego'));
		expect(nuevo).toBe(true);
		const repetido = await interactuar(postaId, userId, tipoReaccion('fuego'));
		expect(repetido).toBe(false);
		const conteos = await conteosDe([postaId]);
		expect(conteos[postaId]!['reaccion:fuego']).toBe(1);
		expect(conteos[postaId]!['guardado']).toBe(1);
		expect(conteos[postaId]!['adhesion:me_sumo']).toBe(2);
		await desinteractuar(postaId, userId, tipoReaccion('fuego'));
		await desinteractuar(postaId, userId, tipoReaccion('fuego'));
		const tras = await conteosDe([postaId]);
		expect(tras[postaId]!['reaccion:fuego']).toBeUndefined();
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
