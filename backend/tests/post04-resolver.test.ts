// TYPE: Functional
// ROLE: Aceptación POST-04 (resolver por regla, idempotencia, ajena, vigencia).
// RESPONSIBILITY: Probar resolver (4 reglas), resuelta idempotente, ajena 403 y fija visible.
// MAIN OPERATION: suite POST-04 con DB real (skip sin TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { HAS_DB, registrar, loguear, postaDe, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('POST-04 resolver y vencimiento', () => {
	gate('consenso/claim/fija resuelven, expira da 400', async () => {
		const u = `post04r_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		for (const regla of ['consenso', 'claim', 'fija']) {
			const id = await postaDe(c, { extra: { regla_resolucion: regla } });
			const r = await c.llamar(`/postas/${id}/resolver`, { method: 'PATCH' });
			expect(r.status).toBe(200);
			expect((r.body as Record<string, unknown>)['resolved']).toBe(true);
		}
		const eid = await postaDe(c, { extra: { regla_resolucion: 'expira' } });
		const e = await c.llamar(`/postas/${eid}/resolver`, { method: 'PATCH' });
		expect(e.status).toBe(400);
	});

	gate('idempotente y ajena 403', async () => {
		const a = `post04a_${sufijo()}`;
		const b = `post04b_${sufijo()}`;
		await registrar(a);
		await registrar(b);
		const ca = await loguear(a);
		const cb = await loguear(b);
		const id = await postaDe(ca, { extra: { regla_resolucion: 'consenso' } });
		const aj = await cb.llamar(`/postas/${id}/resolver`, { method: 'PATCH' });
		expect(aj.status).toBe(403);
		const r1 = await ca.llamar(`/postas/${id}/resolver`, { method: 'PATCH' });
		const r2 = await ca.llamar(`/postas/${id}/resolver`, { method: 'PATCH' });
		expect(r1.status).toBe(200);
		expect(r2.status).toBe(200);
	});

	gate('resuelta sale del feed pero el detalle sigue abierto; fija no vence', async () => {
		const u = `post04v_${sufijo()}`;
		await registrar(u);
		const c = await loguear(u);
		const t = `Fija ${sufijo()}`;
		const fid = await postaDe(c, { titulo: t, extra: { regla_resolucion: 'fija' } });
		const feed = await c.llamar('/feed?limit=100&offset=0');
		expect(feed.status).toBe(200);
		const lista = (feed.body as Array<{ id: string }>).filter((p) => p.id === fid);
		expect(lista.length).toBe(1);
		const rid = await postaDe(c, { extra: { regla_resolucion: 'consenso' } });
		await c.llamar(`/postas/${rid}/resolver`, { method: 'PATCH' });
		const feed2 = await c.llamar('/feed?limit=100&offset=0');
		const l2 = (feed2.body as Array<{ id: string }>).filter((p) => p.id === rid);
		expect(l2.length).toBe(0);
		const det = await c.llamar(`/postas/${rid}`);
		expect(det.status).toBe(200);
		expect((det.body as Record<string, unknown>)['resolved']).toBe(true);
	});
});
