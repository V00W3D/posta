// TYPE: Functional
// ROLE: Aceptación POST-08 (resolver por regla, claim, idempotencia, ajena, aviso).
// RESPONSIBILITY: Probar resolver (4 reglas), claim resolved_by adherido, aviso resuelta.
// MAIN OPERATION: suite POST-08 con DB real (skip sin TEST_PG_DB).
import { describe, test, expect } from 'bun:test';
import { HAS_DB, registrar, loguear, postaDe, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;

describe('POST-08 resolver', () => {
	gate('CA-POST-08-01 por cada regla, idempotencia y ajena', async () => {
		const u = `post08r_${sufijo()}`;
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
		// Ajena 403 + idempotencia 200.
		const b = `post08b_${sufijo()}`;
		await registrar(b);
		const cb = await loguear(b);
		const id = await postaDe(c, { extra: { regla_resolucion: 'consenso' } });
		expect((await cb.llamar(`/postas/${id}/resolver`, { method: 'PATCH' })).status).toBe(403);
		expect((await c.llamar(`/postas/${id}/resolver`, { method: 'PATCH' })).status).toBe(200);
		expect((await c.llamar(`/postas/${id}/resolver`, { method: 'PATCH' })).status).toBe(200);
	});

	gate('CA-POST-08-01 claim resolved_by es el adherido + aviso resuelta (SOC-13)', async () => {
		const autor = `post08a_${sufijo()}`;
		const adherido = `post08c_${sufijo()}`;
		const guardador = `post08g_${sufijo()}`;
		await registrar(autor);
		await registrar(adherido);
		await registrar(guardador);
		const ca = await loguear(autor);
		const cc = await loguear(adherido);
		const cg = await loguear(guardador);
		const id = await postaDe(ca, { extra: { regla_resolucion: 'claim' } });
		const adh = await cc.llamar(`/postas/${id}/adherir`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ tipo: 'me_sumo' })
		});
		expect([200, 201]).toContain(adh.status);
		const gua = await cg.llamar(`/postas/${id}/guardar`, { method: 'POST' });
		expect([200, 201]).toContain(gua.status);
		const r = await ca.llamar(`/postas/${id}/resolver`, { method: 'PATCH' });
		expect(r.status).toBe(200);
		const meC = await cc.llamar('/auth/me');
		const adheridoId = ((meC.body as Record<string, unknown>)['id'] ?? (meC.body as Record<string, unknown>)['user_id']) as string;
		expect((r.body as Record<string, unknown>)['resolved_by']).toBe(adheridoId);
		const det = await ca.llamar(`/postas/${id}`);
		expect((det.body as Record<string, unknown>)['resolved_by']).not.toBeNull();
		// Avisos: adherido y guardador reciben 'resuelta'.
		for (const cli of [cc, cg]) {
			const n = await cli.llamar('/notificaciones?limit=50&offset=0');
			expect(n.status).toBe(200);
			const lista = n.body as Array<{ tipo: string; objeto_id: string }>;
			expect(lista.some((a) => a.tipo === 'resuelta' && a.objeto_id === id)).toBe(true);
		}
	});
});
