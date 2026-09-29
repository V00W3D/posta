// TYPE: Functional
// ROLE: Aceptación SOC-02 (bloquear/silenciar con predicado único).
// RESPONSIBILITY: Verificar bloqueo total, borrado de vínculos y silencio en feed.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB con clientes reales.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, req, sufijo } from './helpers.ts';

const db = HAS_DB ? describe : describe.skip;

db('SOC-02 bloquear y silenciar', () => {
	test('bloquear borra vínculos y todo da 404/403; silenciar filtra mi feed', async () => {
		const s = sufijo();
		const a = await registrar(`bloqa${s}`);
		const b = await registrar(`bloqb${s}`);
		const ca = await loguear(a.username);
		const cb = await loguear(b.username);
		// B sigue a A, A lo bloquea → vínculos borrados ambos sentidos
		await cb.llamar(`/usuarios/${a.username}/seguir`, { method: 'POST' });
		const bl = await ca.llamar(`/usuarios/${b.username}/bloquear`, { method: 'POST' });
		expect(bl.status).toBe(200);
		const per = await cb.llamar(`/usuarios/${a.username}/perfil`);
		expect(per.status).toBe(404);
		const seg = await cb.llamar(`/usuarios/${a.username}/seguir`, { method: 'POST' });
		expect(seg.status).toBe(404);
		const pid = await postaDe(ca);
		const ver = await cb.llamar(`/postas/${pid}`);
		expect(ver.status).toBe(404);
		const adh = await cb.llamar(`/postas/${pid}/adherir`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tipo: 'me_sumo' }) });
		expect([403, 404]).toContain(adh.status);
		const men = await cb.llamar(`/postas/${pid}/mensajes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuerpo: 'hola' }) });
		expect([403, 404]).toContain(men.status);
		// desbloquear revierte el 404 de perfil
		const des = await ca.llamar(`/usuarios/${b.username}/bloquear`, { method: 'DELETE' });
		expect(des.status).toBe(204);
		const per2 = await cb.llamar(`/usuarios/${a.username}/perfil`);
		expect(per2.status).toBe(200);
		// silenciar: la posta de B no sale en el feed de A pero sí en el de C
		const c = await registrar(`bloqc${s}`);
		const cc = await loguear(c.username);
		const sil = await ca.llamar(`/usuarios/${b.username}/silenciar`, { method: 'POST' });
		expect(sil.status).toBe(200);
		const pb = await postaDe(cb, { titulo: `Ruido ${s}` });
		const feedA = await ca.llamar('/feed?limit=50');
		const idsA = ((feedA.body as Array<{ id: string }>) ?? []).map((p) => p.id);
		expect(idsA).not.toContain(pb);
		const feedC = await cc.llamar('/feed?limit=50');
		const idsC = ((feedC.body as Array<{ id: string }>) ?? []).map((p) => p.id);
		expect(idsC).toContain(pb);
		// listas propias
		const lb = await ca.llamar('/cuenta/bloqueados');
		expect(lb.status).toBe(200);
		const ls = await ca.llamar('/cuenta/silenciados');
		expect(ls.status).toBe(200);
		expect(JSON.stringify(ls.body)).toContain(b.username);
		// mapa/buscar no encuentra al bloqueado: A bloquea a B de nuevo y B busca a A
		await ca.llamar(`/usuarios/${b.username}/bloquear`, { method: 'POST' });
		const bus = await cb.llamar(`/mapa/buscar?q=${a.username}&limit=20`);
		expect(JSON.stringify(bus.body)).not.toContain(a.username);
		void req;
	});
});
