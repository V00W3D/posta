// TYPE: Functional
// ROLE: Tests de notificaciones SOC-06 (emisión, filtros, agrupación, lectura).
// RESPONSIBILITY: Verificar aviso único por evento, sin uno mismo/bloqueado, agrupar y marcar.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test; sin ella se saltea.
import { describe, test, expect, beforeAll } from 'bun:test';
import { registrar, loguear, postaDe, sufijo, _resetRateLimits } from './helpers.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

describe('notificaciones SOC-06 (db)', () => {
	beforeAll(() => {
		if (!HAS_DB) console.log('skip notificaciones: falta TEST_PG_DB=posta_test');
		_resetRateLimits();
	});

	gate('seguir genera seguidor_nuevo una sola vez (agrupa)', async () => {
		const s = sufijo();
		const a = await registrar(`nta${s}`);
		const b = await registrar(`ntb${s}`);
		const ca = await loguear(a.username, a.password);
		await ca.llamar('/usuarios/' + b.username + '/seguir', { method: 'POST' });
		await ca.llamar('/usuarios/' + b.username + '/seguir', { method: 'POST' });
		const cb = await loguear(b.username, b.password);
		const cont = await cb.llamar('/notificaciones/contador');
		expect(cont.status).toBe(200);
		expect((cont.body as { sin_leer: number }).sin_leer).toBe(1);
	});

	gate('bloqueado no avisa; adhesión propia no avisa', async () => {
		const s = sufijo();
		const a = await registrar(`ntc${s}`);
		const b = await registrar(`ntd${s}`);
		const ca = await loguear(a.username, a.password);
		const cb = await loguear(b.username, b.password);
		await ca.llamar('/usuarios/' + b.username + '/bloquear', { method: 'POST' });
		await cb.llamar('/usuarios/' + a.username + '/seguir', { method: 'POST' });
		const cont = await ca.llamar('/notificaciones/contador');
		expect((cont.body as { sin_leer: number }).sin_leer).toBe(0);
		const pid = await postaDe(ca, {});
		const adh = await ca.llamar(`/postas/${pid}/adherir`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ tipo: 'me_sumo' })
		});
		expect([200, 201]).toContain(adh.status);
		const cont2 = await ca.llamar('/notificaciones/contador');
		expect((cont2.body as { sin_leer: number }).sin_leer).toBe(0);
	});

	gate('adhesión y mensaje avisan al autor; marcar leída y todas; ajena 404', async () => {
		const s = sufijo();
		const a = await registrar(`nte${s}`);
		const b = await registrar(`ntf${s}`);
		const ca = await loguear(a.username, a.password);
		const cb = await loguear(b.username, b.password);
		const pid = await postaDe(ca, {});
		await cb.llamar(`/postas/${pid}/adherir`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ tipo: 'me_sumo' })
		});
		await cb.llamar(`/postas/${pid}/mensajes`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'hola, me interesa' })
		});
		const lista = await ca.llamar('/notificaciones?limit=20&offset=0');
		expect(lista.status).toBe(200);
		const items = lista.body as Array<{ id: string; tipo: string; leida: string | null }>;
		expect(items.length).toBeGreaterThanOrEqual(2);
		const marca = await ca.llamar(`/notificaciones/${items[0]!.id}/leida`, { method: 'PATCH' });
		expect(marca.status).toBe(200);
		const todas = await ca.llamar('/notificaciones/leer-todas', { method: 'POST' });
		expect(todas.status).toBe(200);
		const cont = await ca.llamar('/notificaciones/contador');
		expect((cont.body as { sin_leer: number }).sin_leer).toBe(0);
		const ajena = await cb.llamar(`/notificaciones/${items[0]!.id}/leida`, { method: 'PATCH' });
		expect(ajena.status).toBe(404);
	});
});
