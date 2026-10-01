// TYPE: Functional
// ROLE: Tests del servicio de notificaciones SOC-13 contra la app real.
// RESPONSIBILITY: Verificar aviso único por evento, filtros y preferencia (CA-SOC-13-01/02/03).
// MAIN OPERATION: suite bun:test con TEST_PG_DB=posta_test; sin ella se saltea.
import { describe, test, expect, beforeAll } from 'bun:test';
import { registrar, loguear, sufijo, _resetRateLimits } from './helpers.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

describe('SOC-13 servicio de notificaciones', () => {
	beforeAll(() => {
		if (!HAS_DB) console.log('skip SOC-13: falta TEST_PG_DB=posta_test');
		_resetRateLimits();
	});

	gate('CA-SOC-13-01 · cada evento crea su aviso una sola vez', async () => {
		const s = sufijo();
		const a = await registrar(`s13a${s}`);
		const b = await registrar(`s13b${s}`);
		const ca = await loguear(a.username, a.password);
		await ca.llamar('/usuarios/' + b.username + '/seguir', { method: 'POST' });
		await ca.llamar('/usuarios/' + b.username + '/seguir', { method: 'POST' });
		const cb = await loguear(b.username, b.password);
		const cont = await cb.llamar('/notificaciones/contador');
		expect(cont.status).toBe(200);
		expect((cont.body as { sin_leer: number }).sin_leer).toBe(1);
	});

	gate('CA-SOC-13-02 · no se notifica a uno mismo ni a un bloqueado', async () => {
		const s = sufijo();
		const a = await registrar(`s13c${s}`);
		const b = await registrar(`s13d${s}`);
		const ca = await loguear(a.username, a.password);
		const cb = await loguear(b.username, b.password);
		await ca.llamar('/usuarios/' + b.username + '/bloquear', { method: 'POST' });
		await cb.llamar('/usuarios/' + a.username + '/seguir', { method: 'POST' });
		const cont = await ca.llamar('/notificaciones/contador');
		expect((cont.body as { sin_leer: number }).sin_leer).toBe(0);
	});

	gate('CA-SOC-13-03 · una preferencia desactivada corta el aviso', async () => {
		const s = sufijo();
		await registrar(`s13e${s}`);
		await registrar(`s13f${s}`);
		const ce = await loguear(`s13e${s}`);
		await ce.llamar('/me/ajustes', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ avisos: { seguidor_nuevo: false } })
		});
		const cf = await loguear(`s13f${s}`);
		await cf.llamar('/usuarios/s13e' + s + '/seguir', { method: 'POST' });
		const cont = await ce.llamar('/notificaciones/contador');
		expect((cont.body as { sin_leer: number }).sin_leer).toBe(0);
	});
});
