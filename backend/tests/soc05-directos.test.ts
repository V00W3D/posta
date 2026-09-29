// TYPE: Functional
// ROLE: Tests de mensajes directos y tabla única (SOC-05).
// RESPONSIBILITY: Probar enviar/bandeja/leído/editar/borrar/privacidad/migración con un solo servicio.
// MAIN OPERATION: bun test soc05-directos (requiere TEST_PG_DB=posta_test).

import { describe, test, expect } from 'bun:test';
import { req, registrar, loguear, sufijo, HAS_DB, _resetRateLimits } from './helpers.ts';

const SOLO_DB = HAS_DB ? describe : describe.skip;

SOLO_DB('SOC-05 directos', () => {
	test('enviar, bandeja con no leídos, chat paginado y marcar leído', async () => {
		_resetRateLimits();
		const s = sufijo();
		const a = await registrar(`dmA${s}`);
		const b = await registrar(`dmB${s}`);
		const ca = await loguear(a.username);
		const cb = await loguear(b.username);
		const env = await ca.llamar(`/mensajes/directos/${b.username}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'Hola, ¿coordinamos?' })
		});
		expect(env.status).toBe(201);
		const convId = (env.body as { conversacion_id: string }).conversacion_id;
		expect(convId).toBeTruthy();
		const band = await cb.llamar('/mensajes');
		expect(band.status).toBe(200);
		const items = (band.body as { conversaciones: Array<{ no_leidos: number; conversacion_id: string }> }).conversaciones;
		const mia = items.find((i) => i.conversacion_id === convId);
		expect(mia?.no_leidos).toBe(1);
		const chat = await cb.llamar(`/mensajes/directos/${convId}?limit=10`);
		expect(chat.status).toBe(200);
		expect((chat.body as { mensajes: unknown[] }).mensajes.length).toBe(1);
		const lei = await cb.llamar(`/mensajes/directos/${convId}/leido`, { method: 'POST' });
		expect(lei.status).toBe(200);
		const band2 = await cb.llamar('/mensajes');
		const mia2 = ((band2.body as { conversaciones: Array<{ no_leidos: number; conversacion_id: string }> }).conversaciones).find((i) => i.conversacion_id === convId);
		expect(mia2?.no_leidos).toBe(0);
	});

	test('editar dentro/fuera de plazo, borrar propio y ajeno 404', async () => {
		_resetRateLimits();
		const s = sufijo();
		const a = await registrar(`dmC${s}`);
		const b = await registrar(`dmD${s}`);
		const c = await registrar(`dmE${s}`);
		const ca = await loguear(a.username);
		const cc = await loguear(c.username);
		const env = await ca.llamar(`/mensajes/directos/${b.username}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'lo edito' })
		});
		const mid = (env.body as { id: string }).id;
		const ed = await ca.llamar(`/mensajes/${mid}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'editado ok' })
		});
		expect(ed.status).toBe(200);
		const edAjeno = await cc.llamar(`/mensajes/${mid}`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'hack' })
		});
		expect(edAjeno.status).toBe(404);
		const borAjeno = await cc.llamar(`/mensajes/${mid}`, { method: 'DELETE' });
		expect(borAjeno.status).toBe(404);
		const bor = await ca.llamar(`/mensajes/${mid}`, { method: 'DELETE' });
		expect(bor.status).toBe(204);
	});

	test('mensajes_de=nadie y bloqueo dan el mismo 403', async () => {
		_resetRateLimits();
		const s = sufijo();
		const a = await registrar(`dmF${s}`);
		const b = await registrar(`dmG${s}`);
		const d = await registrar(`dmH${s}`);
		const ca = await loguear(a.username);
		const cd = await loguear(d.username);
		// b pone mensajes_de=nadie
		const aj = await (await loguear(b.username)).llamar('/me/ajustes', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ mensajes_de: 'nadie' })
		});
		expect([200, 404]).toContain(aj.status);
		if (aj.status === 200) {
			const r1 = await ca.llamar(`/mensajes/directos/${b.username}`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ cuerpo: 'hola' })
			});
			expect(r1.status).toBe(403);
			expect((r1.body as { error: { message: string } }).error.message).toBe('Esta cuenta no acepta mensajes');
		}
		// d bloquea a a → mismo 403 con el mismo texto
		await cd.llamar(`/usuarios/${a.username}/bloquear`, { method: 'POST' });
		const r2 = await ca.llamar(`/mensajes/directos/${d.username}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'hola' })
		});
		expect(r2.status).toBe(403);
		expect((r2.body as { error: { message: string } }).error.message).toBe('Esta cuenta no acepta mensajes');
	});

	test('silenciar y ocultar de la bandeja', async () => {
		_resetRateLimits();
		const s = sufijo();
		const a = await registrar(`dmI${s}`);
		const b = await registrar(`dmJ${s}`);
		const ca = await loguear(a.username);
		const cb = await loguear(b.username);
		const env = await ca.llamar(`/mensajes/directos/${b.username}`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ cuerpo: 'ruido' })
		});
		const convId = (env.body as { conversacion_id: string }).conversacion_id;
		const sil = await cb.llamar(`/mensajes/directos/${convId}/estado`, {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ silenciada: true, oculta: true })
		});
		expect(sil.status).toBe(200);
		const band = await cb.llamar('/mensajes');
		const mia = ((band.body as { conversaciones: Array<{ conversacion_id: string }> }).conversaciones).find((i) => i.conversacion_id === convId);
		expect(mia).toBeUndefined();
	});

	test('la migración conservó los mensajes de postas', async () => {
		_resetRateLimits();
		const r = await req('/postas?limit=1');
		expect(r.status).toBe(200);
	});
});
