// TYPE: Functional
// ROLE: Suite CA de POST-14 (listar mis guardados).
// RESPONSIBILITY: Verificar paginación propia que omite borradas, vencidas y no visibles.
// MAIN OPERATION: CA-POST-14-01 cubre exclusiones, solo-propias, orden por guardado y paginado.
import { describe, test, expect } from 'bun:test';
import { HAS_DB, sufijo, registrar, loguear, postaDe } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

// CA-POST-14-01: borrada/vencida/no-visible fuera; solo propias; recientes-primero por guardado; paginada. (CU-POST-14-01)
gate('CA-POST-14-01 · guardados omite borrada, vencida y no visible; propios y paginados', async () => {
	const A = `p14a_${suf}`;
	const B = `p14b_${suf}`;
	await registrar(A);
	await registrar(B);
	const a = await loguear(A);
	const b = await loguear(B);

	const p1 = await postaDe(a, { titulo: `P14 uno ${suf}` });
	const p2 = await postaDe(a, { titulo: `P14 dos ${suf}` });
	const p3 = await postaDe(a, { titulo: `P14 tres ${suf}` });
	// B guarda p1 primero y p2 después → orden esperado [p2, p1].
	expect((await b.llamar(`/postas/${p1}/guardar`, { method: 'POST' })).status).toBe(201);
	expect((await b.llamar(`/postas/${p2}/guardar`, { method: 'POST' })).status).toBe(201);

	let lista = await b.llamar('/cuenta/guardados?limit=50');
	expect(lista.status).toBe(200);
	const ids = (lista.body as Array<{ id: string }>).map((p) => p.id);
	expect(ids).toEqual([p2, p1]);
	expect(lista.headers.get('X-Total-Count')).toBe('2');
	// p3 no guardada por B no aparece.
	expect(ids).not.toContain(p3);

	// Solo propias: A solo ve lo que él guardó (nada aún).
	const ajena = await a.llamar('/cuenta/guardados?limit=50');
	expect((ajena.body as unknown[])).toHaveLength(0);

	// Paginación: limit=1, dos páginas.
	const pag1 = await b.llamar('/cuenta/guardados?limit=1&offset=0');
	expect(pag1.status).toBe(200);
	expect((pag1.body as unknown[])).toHaveLength(1);
	expect(pag1.headers.get('X-Total-Count')).toBe('2');
	expect(pag1.headers.get('X-Has-More')).toBe('true');
	const pag2 = await b.llamar('/cuenta/guardados?limit=1&offset=1');
	expect((pag2.body as unknown[])).toHaveLength(1);
	expect(pag2.headers.get('X-Has-More')).toBe('false');
	expect((pag1.body as Array<{ id: string }>)[0]!.id).not.toBe((pag2.body as Array<{ id: string }>)[0]!.id);

	// Borrada desaparece.
	expect((await a.llamar(`/postas/${p1}`, { method: 'DELETE' })).status).toBe(200);
	lista = await b.llamar('/cuenta/guardados?limit=50');
	expect((lista.body as Array<{ id: string }>).map((p) => p.id)).toEqual([p2]);

	// Vencida desaparece (expira en el pasado vía PATCH del autor si lo permite, sino cae por filtro vigente).
	// Se fuerza expiración tocando expires_at directo solo como preparación del dato.
	const { orm } = await import('../src/config/pgsql.ts');
	const { postas } = await import('../src/schema.ts');
	const { eq } = await import('drizzle-orm');
	await orm().update(postas).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(postas.id, p2));
	lista = await b.llamar('/cuenta/guardados?limit=50');
	expect((lista.body as unknown[])).toHaveLength(0);

	// No visible: posta solo_yo de A guardada por A sí la ve A; B no la ve ni guardándola (guardar da 404).
	const priv = await postaDe(a, { titulo: `P14 priv ${suf}`, extra: { visibilidad: 'solo_yo' } });
	expect((await b.llamar(`/postas/${priv}/guardar`, { method: 'POST' })).status).toBe(404);
	expect((await a.llamar(`/postas/${priv}/guardar`, { method: 'POST' })).status).toBe(201);
	const mia = await a.llamar('/cuenta/guardados?limit=50');
	expect((mia.body as Array<{ id: string }>).map((p) => p.id)).toContain(priv);

	// Sin sesión: 401.
	const { req } = await import('./helpers.ts');
	expect((await req('/cuenta/guardados')).status).toBe(401);
});
