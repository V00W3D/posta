// TYPE: Functional
// ROLE: Tests POST-16 (conversación de la posta).
// RESPONSIBILITY: Verificar publicar/listar paginado, límites 1-1000, 404 bloqueado y aviso al autor.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB con clientes reales.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, sufijo } from './helpers.ts';

const db = HAS_DB ? describe : describe.skip;

db('POST-16 conversación de la posta', () => {
	test('CA-POST-16-01 publicar, listar paginado y límites de largo', async () => {
		const s = sufijo();
		await registrar(`p16a${s}`);
		await registrar(`p16b${s}`);
		const a = await loguear(`p16a${s}`);
		const b = await loguear(`p16b${s}`);
		const pid = await postaDe(a);
		// publicar feliz
		const c1 = await a.llamar(`/postas/${pid}/mensajes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuerpo: 'hola, me interesa' }) });
		expect(c1.status).toBe(201);
		const c2 = await b.llamar(`/postas/${pid}/mensajes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuerpo: 'dale, coordinamos' }) });
		expect(c2.status).toBe(201);
		// listar paginado: nuevos al final (asc) + headers
		const l1 = await a.llamar(`/postas/${pid}/mensajes?limit=1&offset=0`);
		expect(l1.status).toBe(200);
		expect((l1.body as unknown[]).length).toBe(1);
		expect(l1.headers.get('x-total-count')).toBe('2');
		expect(l1.headers.get('x-has-more')).toBe('true');
		const l2 = await a.llamar(`/postas/${pid}/mensajes?limit=1&offset=1`);
		expect((l2.body as unknown[]).length).toBe(1);
		expect(l2.headers.get('x-has-more')).toBe('false');
		const all = await a.llamar(`/postas/${pid}/mensajes?limit=50&offset=0`);
		const cuerpos = (all.body as Array<{ cuerpo: string }>).map((m) => m.cuerpo);
		expect(cuerpos).toEqual(['hola, me interesa', 'dale, coordinamos']);
		// límites de largo: vacío y >1000 → 400
		const v = await a.llamar(`/postas/${pid}/mensajes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuerpo: '' }) });
		expect(v.status).toBe(400);
		const largo = await a.llamar(`/postas/${pid}/mensajes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuerpo: 'x'.repeat(1001) }) });
		expect(largo.status).toBe(400);
		const mil = await a.llamar(`/postas/${pid}/mensajes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuerpo: 'y'.repeat(1000) }) });
		expect(mil.status).toBe(201);
		// aviso al autor: b escribió → autor a tiene notificación mensaje_posta
		const av = await a.llamar('/notificaciones?limit=50');
		expect(av.status).toBe(200);
		expect(JSON.stringify(av.body)).toContain('mensaje_posta');
		// bloqueado por el autor: POST y GET → 404 idéntico a inexistente
		await a.llamar(`/usuarios/p16b${s}/bloquear`, { method: 'POST' });
		const bl = await b.llamar(`/postas/${pid}/mensajes`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cuerpo: 'no deberías verme' }) });
		expect(bl.status).toBe(404);
		const blg = await b.llamar(`/postas/${pid}/mensajes?limit=20`);
		expect(blg.status).toBe(404);
		const fake = await a.llamar('/postas/00000000-0000-0000-0000-000000000000/mensajes?limit=20');
		expect(fake.status).toBe(blg.status);
	});
});
