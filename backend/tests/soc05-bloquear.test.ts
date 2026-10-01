// TYPE: Functional
// ROLE: Aceptación SOC-05 (bloquear: corta vínculos y cierra 9 acciones sin aviso).
// RESPONSIBILITY: Verificar rutas canónicas, corte ambos sentidos y predicado en las 9 acciones.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB con clientes reales.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, sufijo } from './helpers.ts';

const db = HAS_DB ? describe : describe.skip;

db('SOC-05 bloquear', () => {
	test('CA-SOC-05-01 tras bloquear cada acción da 404 o 403 sin aviso', async () => {
		const s = sufijo();
		const a = await registrar(`s5a${s}`);
		const b = await registrar(`s5b${s}`);
		const ca = await loguear(a.username);
		const cb = await loguear(b.username);
		const pid = await postaDe(ca, { titulo: `S5 ${s}` });
		// grupo de A para invitar
		const g = await ca.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug: `s5g${s}`, nombre: `G ${s}` }) });
		expect(g.status).toBe(201);
		const slug = (g.body as { slug: string }).slug;
		const bl = await ca.llamar(`/usuarios/${b.username}/bloquear`, { method: 'POST' });
		expect(bl.status).toBe(200);
		// 1 perfil 2 posta 3 seguir 4 adherir 5 mensajes posta 6 directo 7 invitar 8 buscar 9 mapa
		expect((await cb.llamar(`/usuarios/${a.username}/perfil`)).status).toBe(404);
		expect((await cb.llamar(`/postas/${pid}`)).status).toBe(404);
		expect((await cb.llamar(`/usuarios/${a.username}/seguir`, { method: 'POST' })).status).toBe(404);
		expect((await cb.llamar(`/postas/${pid}/adherir`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tipo: 'me_sumo' }) })).status).toSatisfy((n) => [403, 404].includes(n));
		expect((await cb.llamar(`/postas/${pid}/mensajes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuerpo: 'hola' }) })).status).toSatisfy((n) => [403, 404].includes(n));
		expect((await cb.llamar(`/mensajes/directos/${a.username}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuerpo: 'hola' }) })).status).toSatisfy((n) => [403, 404].includes(n));
		expect((await ca.llamar(`/grupos/${slug}/invitar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: b.username }) })).status).toBe(404);
		const bus = await cb.llamar(`/postas?autor=${a.username}&limit=20`);
		expect(JSON.stringify(bus.body)).not.toContain(pid);
		const mapa = await cb.llamar(`/mapa/buscar?q=${a.username}&limit=20`);
		expect(JSON.stringify(mapa.body)).not.toContain(a.username);
		// sin aviso: B no recibe notificación del bloqueo
		const nt = await cb.llamar('/notificaciones?limit=50');
		expect(JSON.stringify(nt.body)).not.toContain('bloqueo');
		// idempotente + canónica confirmada (sin alias viejo): repetir da 200
		expect((await ca.llamar(`/usuarios/${b.username}/bloquear`, { method: 'POST' })).status).toBe(200);
	});

	test('CA-SOC-05-02 bloquear borra sigue y cercano en ambos sentidos', async () => {
		const s = sufijo();
		const a = await registrar(`s5c${s}`);
		const b = await registrar(`s5d${s}`);
		const ca = await loguear(a.username);
		const cb = await loguear(b.username);
		await ca.llamar(`/usuarios/${b.username}/seguir`, { method: 'POST' });
		await ca.llamar(`/usuarios/${b.username}/cercano`, { method: 'POST' });
		await cb.llamar(`/usuarios/${a.username}/seguir`, { method: 'POST' });
		await cb.llamar(`/usuarios/${a.username}/cercano`, { method: 'POST' });
		expect((await ca.llamar(`/usuarios/${b.username}/bloquear`, { method: 'POST' })).status).toBe(200);
		const v1 = await ca.llamar(`/usuarios/${b.username}/vinculo`);
		expect((v1.body as { estado: string; cercano: boolean }).estado).toBe('ninguno');
		expect((v1.body as { estado: string; cercano: boolean }).cercano).toBe(false);
		const v2 = await cb.llamar(`/usuarios/${a.username}/vinculo`);
		expect((v2.body as { estado: string; cercano: boolean }).estado).toBe('ninguno');
		expect((v2.body as { estado: string; cercano: boolean }).cercano).toBe(false);
	});
});
