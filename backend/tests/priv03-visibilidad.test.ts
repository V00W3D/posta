// TYPE: Functional
// ROLE: Tests de PRIV-03 (visibilidad de cada posta).
// RESPONSIBILITY: Verificar default publica, niveles, cambio solo autor, 400 inválida/grupo sin grupo.
// MAIN OPERATION: e2e crear/editar/leer con visores autor, desconocido y anónimo.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, req, sufijo, _resetRateLimits } from './helpers.ts';

const describeDb = HAS_DB ? describe : describe.skip;

describeDb('PRIV-03 visibilidad de cada posta', () => {
	test('CA-PRIV-03-01 cambiar de publica a seguidores oculta la posta a desconocidos', async () => {
		_resetRateLimits();
		const s = sufijo();
		const autor = await registrar(`p3aut${s}`);
		const ajeno = await registrar(`p3aje${s}`);
		const cAut = await loguear(autor.username);
		const cAje = await loguear(ajeno.username);
		const id = await postaDe(cAut, { titulo: `P3 pub ${s}`, extra: { visibilidad: 'publica' } });
		// Desconocido la ve mientras es publica.
		expect((await cAje.llamar(`/postas/${id}`)).status).toBe(200);
		// El autor la restringe: aplica de inmediato.
		const ed = await cAut.llamar(`/postas/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ visibilidad: 'seguidores' }) });
		expect(ed.status).toBe(200);
		// Desconocido ya no la ve (404 sin oráculo); anónimo tampoco; el autor sí.
		expect((await cAje.llamar(`/postas/${id}`)).status).toBe(404);
		expect((await req(`/postas/${id}`)).status).toBe(404);
		expect((await cAut.llamar(`/postas/${id}`)).status).toBe(200);
		// Tampoco aparece en el feed del desconocido.
		const feed = await cAje.llamar('/feed?limit=50');
		expect(feed.status).toBe(200);
		const items = (feed.body as Array<{ id: string }> ?? []);
		expect(items.some((p) => p.id === id)).toBe(false);
	});

	test('default publica + 400 invalida + 400 grupo sin grupo + solo el autor cambia', async () => {
		_resetRateLimits();
		const s = sufijo();
		const autor = await registrar(`p3baut${s}`);
		const ajeno = await registrar(`p3baje${s}`);
		const cAut = await loguear(autor.username);
		const cAje = await loguear(ajeno.username);
		// Sin visibilidad viaja publica por defecto.
		const id = await postaDe(cAut, { titulo: `P3 def ${s}` });
		const det = await cAje.llamar(`/postas/${id}`);
		expect(det.status).toBe(200);
		// Nivel inválido: 400 con campo.
		const mala = await cAut.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `P3 mal ${s}`, visibilidad: 'amigos' }) });
		expect(mala.status).toBe(400);
		expect((mala.body as { error: { field?: string } }).error.field).toBe('visibilidad');
		// Grupo sin pertenecer a un grupo: 400.
		const g0 = await cAut.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `P3 gru ${s}`, visibilidad: 'grupo' }) });
		expect(g0.status).toBe(400);
		// Pasar a grupo una posta sin grupo: 400.
		const g1 = await cAut.llamar(`/postas/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ visibilidad: 'grupo' }) });
		expect(g1.status).toBe(400);
		// Ajeno no puede cambiarla: 403 (la autoría la exige el guard único).
		const aj = await cAje.llamar(`/postas/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ visibilidad: 'solo_yo' }) });
		expect(aj.status).toBe(403);
		// Sin sesión: 401.
		expect((await req(`/postas/${id}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ visibilidad: 'solo_yo' }) })).status).toBe(401);
	});
});
