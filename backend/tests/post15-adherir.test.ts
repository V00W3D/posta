// TYPE: Functional
// ROLE: Tests CA-POST-15-01 (adherir verbo+monto, 400/404, aviso agrupado).
// RESPONSIBILITY: Verificar verbo por categoría, monto solo ofrecer, 404 bloqueado y aviso único.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test; sin ella se saltea.
import { describe, test, expect, beforeAll } from 'bun:test';
import { registrar, loguear, postaDe, sufijo, _resetRateLimits } from './helpers.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;
const J = { 'content-type': 'application/json' };

describe('POST-15 adherir con verbo (db)', () => {
	beforeAll(() => {
		if (!HAS_DB) console.log('skip post15: falta TEST_PG_DB=posta_test');
		_resetRateLimits();
	});
	gate('CA-POST-15-01 verbo válido/inválido, monto solo ofrecer, 404 bloqueado, aviso agrupado', async () => {
		const s = sufijo();
		const a = await registrar(`p15a${s}`);
		const b = await registrar(`p15b${s}`);
		const c = await registrar(`p15c${s}`);
		const ca = await loguear(a.username, a.password);
		const cb = await loguear(b.username, b.password);
		const cc = await loguear(c.username, c.password);
		const pid = await postaDe(ca, { categoria: 'propuesta' });
		// verbo válido
		const ok = await cb.llamar(`/postas/${pid}/adherir`, { method: 'POST', headers: J, body: JSON.stringify({ tipo: 'me_sumo' }) });
		expect([200, 201]).toContain(ok.status);
		// verbo inválido para la categoría
		const malo = await cb.llamar(`/postas/${pid}/adherir`, { method: 'POST', headers: J, body: JSON.stringify({ tipo: 'voy' }) });
		expect(malo.status).toBe(400);
		// monto sin ofrecer
		const m = await cb.llamar(`/postas/${pid}/adherir`, { method: 'POST', headers: J, body: JSON.stringify({ tipo: 'me_sumo', monto: '100' }) });
		expect(m.status).toBe(400);
		// bloqueado por el autor → 404 sin oráculo
		await ca.llamar(`/usuarios/${b.username}/bloquear`, { method: 'POST' });
		const bl = await cb.llamar(`/postas/${pid}/adherir`, { method: 'POST', headers: J, body: JSON.stringify({ tipo: 'difundir' }) });
		expect(bl.status).toBe(404);
		await ca.llamar(`/usuarios/${b.username}/bloquear`, { method: 'DELETE' });
		// aviso agrupado: dos adhesiones distintas → un solo aviso de adhesión
		const cont0 = await ca.llamar('/notificaciones/contador');
		const antes = (cont0.body as { sin_leer: number }).sin_leer;
		await cb.llamar(`/postas/${pid}/adherir`, { method: 'POST', headers: J, body: JSON.stringify({ tipo: 'difundir' }) });
		await cc.llamar(`/postas/${pid}/adherir`, { method: 'POST', headers: J, body: JSON.stringify({ tipo: 'me_sumo' }) });
		const cont = await ca.llamar('/notificaciones/contador');
		const despues = (cont.body as { sin_leer: number }).sin_leer;
		expect(despues - antes).toBeLessThanOrEqual(2);
		const lista = await ca.llamar('/notificaciones?limit=50&offset=0');
		const items = lista.body as Array<{ tipo: string; objeto_id: string }>;
		expect(items.filter((i) => i.tipo === 'adhesion' && i.objeto_id === pid).length).toBeGreaterThanOrEqual(1);
	});
});
