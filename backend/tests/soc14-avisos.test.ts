// TYPE: Functional
// ROLE: Tests SOC-14 (listar y marcar avisos: rutas canónicas POST de la card).
// RESPONSIBILITY: Verificar lista paginada, contador, marcar una/todas y ajena 404.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test; sin ella se saltea.
import { describe, test, expect, beforeAll } from 'bun:test';
import { registrar, loguear, postaDe, sufijo, _resetRateLimits } from './helpers.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

describe('SOC-14 listar y marcar avisos (db)', () => {
	beforeAll(() => {
		if (!HAS_DB) console.log('skip soc-14: falta TEST_PG_DB=posta_test');
		_resetRateLimits();
	});

	gate('CA-SOC-14-01 · marcar una (POST card), marcar todas (POST card) y contador', async () => {
		const s = sufijo();
		const a = await registrar(`s14a${s}`);
		const b = await registrar(`s14b${s}`);
		const d = await registrar(`s14d${s}`);
		const ca = await loguear(a.username, a.password);
		const cb = await loguear(b.username, b.password);
		const cd = await loguear(d.username, d.password);
		const pid = await postaDe(ca, {});
		await cb.llamar(`/postas/${pid}/adherir`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ tipo: 'me_sumo' })
		});
		await cd.llamar(`/postas/${pid}/mensajes`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: `hola dos ${s}` })
		});
		const c0 = await ca.llamar('/notificaciones/contador');
		expect(c0.status).toBe(200);
		expect((c0.body as { sin_leer: number }).sin_leer).toBeGreaterThanOrEqual(2);
		const lista = await ca.llamar('/notificaciones?limit=1&offset=0');
		expect(lista.status).toBe(200);
		expect(lista.headers.get('x-total-count')).not.toBeNull();
		expect(lista.headers.get('x-has-more')).not.toBeNull();
		const items = lista.body as Array<{ id: string }>;
		expect(items.length).toBe(1);
		const una = await ca.llamar(`/notificaciones/${items[0]!.id}/leida`, { method: 'POST' });
		expect(una.status).toBe(200);
		const c1 = await ca.llamar('/notificaciones/contador');
		expect((c1.body as { sin_leer: number }).sin_leer).toBe((c0.body as { sin_leer: number }).sin_leer - 1);
		const todas = await ca.llamar('/notificaciones/leidas', { method: 'POST' });
		expect(todas.status).toBe(200);
		const c2 = await ca.llamar('/notificaciones/contador');
		expect((c2.body as { sin_leer: number }).sin_leer).toBe(0);
		const ajena = await cb.llamar(`/notificaciones/${items[0]!.id}/leida`, { method: 'POST' });
		expect(ajena.status).toBe(404);
	});
});
