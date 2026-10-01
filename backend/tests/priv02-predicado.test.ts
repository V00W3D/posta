// TYPE: Functional
// ROLE: Tests de PRIV-02 (predicado único de visibilidad).
// RESPONSIBILITY: Verificar matriz 5 niveles × 7 visores, 404 sin oráculo y uso en listados.
// MAIN OPERATION: matriz puedeVer + e2e detalle/feed/guardados/perfil/contadores/ciudad.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, postaDe, registrar, req, sufijo, _resetRateLimits } from './helpers.ts';
import { puedeVer, visiblePara } from '../src/modules/privacidad/visibilidad.ts';
import { orm } from '../src/config/pgsql.ts';
import { sql } from 'drizzle-orm';

const describeDb = HAS_DB ? describe : describe.skip;

describeDb('PRIV-02 predicado único', () => {
	test('CA-PRIV-02-01 matriz 5 niveles × 7 visores (anonimo, ajeno, seguidor, cercano, miembro, autor, admin)', async () => {
		_resetRateLimits();
		const s = sufijo();
		const autor = await registrar(`v2aut${s}`);
		const ajeno = await registrar(`v2aje${s}`);
		const seguidor = await registrar(`v2seg${s}`);
		const cercano = await registrar(`v2cer${s}`);
		const miembro = await registrar(`v2mie${s}`);
		const admU = await registrar(`v2adm${s}`);
		const cAut = await loguear(autor.username);
		const cAje = await loguear(ajeno.username);
		const cSeg = await loguear(seguidor.username);
		const cCer = await loguear(cercano.username);
		const cMie = await loguear(miembro.username);
		await cSeg.llamar(`/usuarios/${autor.username}/seguir`, { method: 'POST' });
		await cCer.llamar(`/usuarios/${autor.username}/seguir`, { method: 'POST' });
		await cCer.llamar(`/usuarios/${autor.username}/cercano`, { method: 'POST' });
		// Grupo con miembro.
		const slug = `v2g${s}`.toLowerCase();
		expect((await cAut.llamar('/grupos', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ slug, nombre: 'G V2' }) })).status).toBe(201);
		expect((await cMie.llamar(`/grupos/${slug}/solicitar`, { method: 'POST' })).status).toBeLessThan(300);
		expect((await cAut.llamar(`/grupos/${slug}/aceptar`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: miembro.username }) })).status).toBeLessThan(300);
		// Admin: role_id al rol admin.
		const admRol = await orm().execute(sql`SELECT "id" FROM "roles" WHERE "name" = 'admin' LIMIT 1`);
		const admId = (admRol as unknown as Array<{ id: string }>)[0]!.id;
		await orm().execute(sql`UPDATE "users" SET "role_id" = ${admId}::uuid WHERE "id" = ${admU.user_id}::uuid`);
		const cAdm = await loguear(admU.username);

		const ids: Record<string, string> = {
			publica: await postaDe(cAut, { titulo: `V2 pub ${s}`, extra: { visibilidad: 'publica' } }),
			seguidores: await postaDe(cAut, { titulo: `V2 seg ${s}`, extra: { visibilidad: 'seguidores' } }),
			cercanos: await postaDe(cAut, { titulo: `V2 cer ${s}`, extra: { visibilidad: 'cercanos' } }),
			solo_yo: await postaDe(cAut, { titulo: `V2 yop ${s}`, extra: { visibilidad: 'solo_yo' } })
		};
		// Posta de grupo (miembro la ve, ajeno no).
		const g = await cAut.llamar('/postas', { method: 'POST', headers: { 'content-type': 'application/json', 'Idempotency-Key': crypto.randomUUID() }, body: JSON.stringify({ categoria: 'propuesta', titulo: `V2 gru ${s}`, visibilidad: 'grupo', grupo_slug: slug }) });
		expect(g.status).toBe(201);
		ids['grupo'] = (g.body as { id: string }).id;

		const ver = async (id: string, c: { llamar: (p: string, i?: RequestInit) => Promise<{ status: number }> } | null) =>
			c ? (await c.llamar(`/postas/${id}`)).status : (await req(`/postas/${id}`)).status;

		// Anónimo: solo publica.
		expect(await ver(ids['publica']!, null)).toBe(200);
		for (const n of ['seguidores', 'cercanos', 'solo_yo', 'grupo']) expect(await ver(ids[n]!, null)).toBe(404);
		// Ajeno: solo publica.
		expect(await ver(ids['publica']!, cAje)).toBe(200);
		for (const n of ['seguidores', 'cercanos', 'solo_yo', 'grupo']) expect(await ver(ids[n]!, cAje)).toBe(404);
		// Seguidor: publica + seguidores.
		expect(await ver(ids['seguidores']!, cSeg)).toBe(200);
		expect(await ver(ids['cercanos']!, cSeg)).toBe(404);
		expect(await ver(ids['grupo']!, cSeg)).toBe(404);
		// Cercano: publica + seguidores + cercanos.
		expect(await ver(ids['seguidores']!, cCer)).toBe(200);
		expect(await ver(ids['cercanos']!, cCer)).toBe(200);
		expect(await ver(ids['solo_yo']!, cCer)).toBe(404);
		// Miembro (no seguidor): publica + grupo.
		expect(await ver(ids['grupo']!, cMie)).toBe(200);
		expect(await ver(ids['seguidores']!, cMie)).toBe(404);
		// Autor: todo.
		for (const n of ['publica', 'seguidores', 'cercanos', 'solo_yo', 'grupo']) expect(await ver(ids[n]!, cAut)).toBe(200);
		// Admin: todo.
		for (const n of ['publica', 'seguidores', 'cercanos', 'solo_yo', 'grupo']) expect(await ver(ids[n]!, cAdm)).toBe(200);

		// 404 idéntico a inexistente (sin oráculo): mismo cuerpo.
		const no = await req('/postas/00000000-0000-0000-0000-000000000000');
		const inv = await req(`/postas/${ids['solo_yo']}`);
		expect(no.status).toBe(404);
		expect(inv.status).toBe(404);
		expect((inv.body as { error: { code: string; message: string } }).error.code).toBe((no.body as { error: { code: string } }).error.code);
		expect((inv.body as { error: { code: string; message: string } }).error.message).toBe((no.body as { error: { message: string } }).error.message);
		expect('request_id' in ((inv.body as { error: object }).error)).toBe('request_id' in ((no.body as { error: object }).error));

		// Feed/mapa-buscar/guardados/perfil/contadores/ciudad usan el predicado.
		const feed = await cAje.llamar('/feed?limit=100');
		const ft = JSON.stringify(feed.body);
		expect(ft).toContain(`V2 pub ${s}`);
		expect(ft).not.toContain(`V2 seg ${s}`);
		expect(ft).not.toContain(`V2 yop ${s}`);
		const mb = await cAje.llamar(`/mapa/buscar?q=v2%20pub%20${s}`);
		expect(mb.status).toBe(200);
		await cAje.llamar(`/postas/${ids['publica']}/guardar`, { method: 'POST' });
		const grd = await cAje.llamar('/cuenta/guardados?limit=100');
		expect(JSON.stringify(grd.body)).toContain(`V2 pub ${s}`);
		const perf = await cAje.llamar(`/usuarios/${autor.username}/perfil`);
		expect(perf.status).toBe(200);
		const cont = await cAje.llamar(`/usuarios/${autor.username}/contadores`);
		expect(cont.status).toBe(200);
		const ciu = await cAje.llamar('/world/plots?x0=0&y0=0&x1=9&y1=9');
		expect(ciu.status).toBe(200);
		// visiblePara existe y es fragmento SQL único (drizzle SQL, no string).
		const { SQL } = await import('drizzle-orm');
		expect(visiblePara(null)).toBeInstanceOf(SQL);
		// puedeVer unitaria: grupo sin grupoId no se ve; admin siempre.
		expect(await puedeVer(null, { authorId: 'x', visibilidad: 'grupo', grupoId: null })).toBe(false);
		expect(await puedeVer({ id: 'y', rol: 'admin' }, { authorId: 'x', visibilidad: 'solo_yo' })).toBe(true);
		await orm().execute(sql`UPDATE "users" SET "role_id" = (SELECT "role_id" FROM "users" WHERE "id" = ${autor.user_id}::uuid) WHERE "id" = ${admU.user_id}::uuid`);
	});

	test('CA-PRIV-02-02 el predicado es la única fuente (chequeo CI)', async () => {
		const { readFileSync } = await import('node:fs');
		const ci = readFileSync('../backend/scripts/ci-greps.sh', 'utf8');
		expect(ci).toContain('modules/privacidad/visibilidad.ts');
		expect(ci).toContain("'(privado|solo_yo|publica)'");
	});
});
