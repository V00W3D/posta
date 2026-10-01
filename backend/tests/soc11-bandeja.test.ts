// TYPE: Functional
// ROLE: Tests de aceptación de SOC-11 (bandeja y lecturas).
// RESPONSIBILITY: Probar bandeja con no leídos, hilo que marca leído al abrir, POST leído y 404 ajeno.
// MAIN OPERATION: bun test soc11-bandeja (requiere TEST_PG_DB=posta_test).

import { describe, test, expect } from 'bun:test';
import { registrar, loguear, sufijo, HAS_DB, _resetRateLimits } from './helpers.ts';

const SOLO_DB = HAS_DB ? describe : describe.skip;

SOLO_DB('SOC-11 bandeja y lecturas', () => {
	test('CA-SOC-11-01: el contador de no leídos baja al abrir el hilo y al marcar leído', async () => {
		_resetRateLimits();
		const s = sufijo();
		const a = await registrar(`bxA${s}`);
		const b = await registrar(`bxB${s}`);
		const ca = await loguear(a.username);
		const cb = await loguear(b.username);
		const env = await ca.llamar(`/mensajes/directos/${b.username}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'pendiente de respuesta' })
		});
		expect(env.status).toBe(201);
		const convId = (env.body as { conversacion_id: string }).conversacion_id;
		const band1 = await cb.llamar('/mensajes');
		expect(band1.status).toBe(200);
		const item1 = ((band1.body as { conversaciones: Array<{ conversacion_id: string; no_leidos: number; ultimo_mensaje: unknown }> }).conversaciones).find((i) => i.conversacion_id === convId);
		expect(item1?.no_leidos).toBe(1);
		expect(item1?.ultimo_mensaje).toBeTruthy();
		// Abrir el hilo marca leído (postcondición CU-SOC-11-01) sin POST explícito.
		const chat = await cb.llamar(`/mensajes/directos/${convId}?limit=50`);
		expect(chat.status).toBe(200);
		const band2 = await cb.llamar('/mensajes');
		const item2 = ((band2.body as { conversaciones: Array<{ conversacion_id: string; no_leidos: number }> }).conversaciones).find((i) => i.conversacion_id === convId);
		expect(item2?.no_leidos).toBe(0);
		// Nuevo mensaje vuelve a subir; POST leído lo baja.
		// (SOC-12: con solicitud pendiente el 2.º mensaje da 403; B acepta primero.)
		const acp = await cb.llamar(`/mensajes/${convId}/aceptar`, { method: 'POST' });
		expect(acp.status).toBe(200);
		const env2 = await ca.llamar(`/mensajes/directos/${b.username}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'segundo pendiente' })
		});
		expect(env2.status).toBe(201);
		const band3 = await cb.llamar('/mensajes');
		expect(((band3.body as { conversaciones: Array<{ conversacion_id: string; no_leidos: number }> }).conversaciones).find((i) => i.conversacion_id === convId)?.no_leidos).toBe(1);
		const lei = await cb.llamar(`/mensajes/directos/${convId}/leido`, { method: 'POST' });
		expect(lei.status).toBe(200);
		const band4 = await cb.llamar('/mensajes');
		expect(((band4.body as { conversaciones: Array<{ conversacion_id: string; no_leidos: number }> }).conversaciones).find((i) => i.conversacion_id === convId)?.no_leidos).toBe(0);
		// Hilo paginado con cursor por fecha.
		const pag = await cb.llamar(`/mensajes/directos/${convId}?limit=1&antes=${encodeURIComponent(new Date().toISOString())}`);
		expect(pag.status).toBe(200);
		// Conversación ajena: 404.
		const rc = await registrar(`bxC${s}`);
		const cc = await loguear(rc.username);
		const aj = await cc.llamar(`/mensajes/directos/${convId}?limit=10`);
		expect(aj.status).toBe(404);
		const aj2 = await cc.llamar(`/mensajes/directos/${convId}/leido`, { method: 'POST' });
		expect(aj2.status).toBe(404);
	});
});
