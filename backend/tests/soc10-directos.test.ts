// TYPE: Functional
// ROLE: Tests de enviar un mensaje directo (SOC-10).
// RESPONSIBILITY: Probar la canónica POST /mensajes con bloqueos, 400, solicitud, aviso y 404 ajeno.
// MAIN OPERATION: bun test soc10-directos (requiere TEST_PG_DB=posta_test).

import { describe, test, expect } from 'bun:test';
import { loguear, registrar, sufijo, HAS_DB, _resetRateLimits } from './helpers.ts';

const SOLO_DB = HAS_DB ? describe : describe.skip;

SOLO_DB('SOC-10 enviar directo', () => {
	test('CA-SOC-10-01: mensajes_de=nadie y bloqueo dan la misma respuesta (canónica POST /mensajes)', async () => {
		_resetRateLimits();
		const s = sufijo();
		const a = await registrar(`s10a${s}`);
		const b = await registrar(`s10b${s}`);
		const d = await registrar(`s10d${s}`);
		const ca = await loguear(a.username);
		const cb = await loguear(b.username);
		await cb.llamar('/me/ajustes', { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mensajes_de: 'nadie' }) });
		const r1 = await ca.llamar('/mensajes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ destinatario: b.username, cuerpo: 'hola' }) });
		expect(r1.status).toBe(403);
		const cd = await loguear(d.username);
		await cd.llamar(`/usuarios/${a.username}/bloquear`, { method: 'POST' });
		const r2 = await ca.llamar('/mensajes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ destinatario: d.username, cuerpo: 'hola' }) });
		expect(r2.status).toBe(403);
		expect((r2.body as { error: { message: string } }).error.message).toBe((r1.body as { error: { message: string } }).error.message);
	});

	test('CA-SOC-10-01b: cuerpo fuera de 1-1000 da 400; primer mensaje queda solicitud y avisa', async () => {
		_resetRateLimits();
		const s = sufijo();
		const a = await registrar(`s10e${s}`);
		const b = await registrar(`s10f${s}`);
		const ca = await loguear(a.username);
		const cb = await loguear(b.username);
		const v1 = await ca.llamar('/mensajes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ destinatario: b.username, cuerpo: '' }) });
		expect(v1.status).toBe(400);
		const v2 = await ca.llamar('/mensajes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ destinatario: b.username, cuerpo: 'x'.repeat(1001) }) });
		expect(v2.status).toBe(400);
		const env = await ca.llamar('/mensajes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ destinatario: b.username, cuerpo: 'hola, coordinamos' }) });
		expect(env.status).toBe(201);
		const convId = (env.body as { conversacion_id: string }).conversacion_id;
		const chat = await cb.llamar(`/mensajes/directos/${convId}?limit=10`);
		expect(chat.status).toBe(200);
		expect((chat.body as { solicitud: boolean }).solicitud).toBe(true);
		const not = await cb.llamar('/notificaciones?limit=10');
		expect(not.status).toBe(200);
		const items = (not.body as Array<{ tipo: string }>);
		expect(items.some((n) => n.tipo === 'mensaje_directo')).toBe(true);
	});

	test('CA-SOC-10-02: un chat ajeno devuelve 404', async () => {
		_resetRateLimits();
		const s = sufijo();
		const a = await registrar(`s10g${s}`);
		const b = await registrar(`s10h${s}`);
		const c = await registrar(`s10i${s}`);
		const ca = await loguear(a.username);
		const cc = await loguear(c.username);
		const env = await ca.llamar(`/mensajes/directos/${b.username}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuerpo: 'privado' }) });
		const convId = (env.body as { conversacion_id: string }).conversacion_id;
		const aj = await cc.llamar(`/mensajes/directos/${convId}?limit=10`);
		expect(aj.status).toBe(404);
	});
});
