// POST-06: guardar postas — idempotencia, listado, conteo solo autor, headers.
// TYPE: Functional — tests de aceptación de guardados contra DB real (skip sin TEST_PG_DB).
import { describe, test, expect, beforeAll } from 'bun:test';
import { req, HAS_DB, sufijo, registrar, loguear, postaDe } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('POST-06 guardar postas (db)', () => {
	let autor = '';
	let otro = '';
	let cookieA = '';
	let cookieB = '';
	let postaId = '';
	const A = `g06a_${suf}`;
	const B = `g06b_${suf}`;
	gate('alta de dos usuarios y una posta', async () => {
		await registrar(A);
		await registrar(B);
		const cA = await loguear(A);
		const cB = await loguear(B);
		cookieA = cA.cookie;
		cookieB = cB.cookie;
		autor = cA.user_id;
		otro = cB.user_id;
		void otro;
		postaId = await postaDe(cA, { titulo: `G06 ${suf}` });
	});
	gate('idempotencia 201 luego 200', async () => {
		const g1 = await req(`/postas/${postaId}/guardar`, { method: 'POST', headers: { cookie: cookieB } });
		expect(g1.status).toBe(201);
		const g2 = await req(`/postas/${postaId}/guardar`, { method: 'POST', headers: { cookie: cookieB } });
		expect(g2.status).toBe(200);
		expect(g2.body).toEqual({ guardada: true });
	});
	gate('conteo solo autor: autor ve 1, ajeno ve 0', async () => {
		const fA = await req('/feed?limit=50', { headers: { cookie: cookieA } });
		const itemA = (fA.body as Array<Record<string, unknown>>).find((i) => i['id'] === postaId) as Record<string, unknown>;
		expect(itemA['n_guardados']).toBe(1);
		const fB = await req('/feed?limit=50', { headers: { cookie: cookieB } });
		const itemB = (fB.body as Array<Record<string, unknown>>).find((i) => i['id'] === postaId) as Record<string, unknown>;
		expect(itemB['n_guardados']).toBe(0);
		expect(itemB['guardada']).toBe(true);
	});
	gate('listado paginado con headers y borrada que desaparece', async () => {
		const l = await req('/cuenta/guardados?limit=20', { headers: { cookie: cookieB } });
		expect(l.status).toBe(200);
		expect(l.headers.get('x-total-count')).not.toBeNull();
		expect(l.headers.get('x-has-more')).not.toBeNull();
		expect((l.body as unknown[]).length).toBeGreaterThanOrEqual(1);
		// Borra la posta como autor y ya no aparece en guardados del otro.
		const del = await req(`/postas/${postaId}`, {
			method: 'DELETE',
			headers: { cookie: cookieA, 'content-type': 'application/json' },
			body: JSON.stringify({})
		});
		expect([200, 204]).toContain(del.status);
		const l2 = await req('/cuenta/guardados?limit=20', { headers: { cookie: cookieB } });
		const ids = (l2.body as Array<Record<string, unknown>>).map((i) => i['id']);
		expect(ids).not.toContain(postaId);
	});
	gate('autor queda registrado', async () => {
		expect(autor.length).toBeGreaterThan(0);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
