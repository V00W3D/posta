// TYPE: Functional
// ROLE: Tests de aceptación de POST-21 (feed con filtros y orden).
// RESPONSIBILITY: Verificar filtros categoria/zona, orden vencen_pronto y headers.
// MAIN OPERATION: Suite CA-POST-21-01 contra GET /feed real con TEST_PG_DB.

import { describe, test, expect } from 'bun:test';
import { req, HAS_DB, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const suf = sufijo();

describe('POST-21 feed (db)', () => {
	let cookie = '';
	const U = `p21_${suf}`;
	const P = 'Clave1234!';
	const Z = `ZP21 ${suf}`;
	gate('CA-POST-21-01 · filtros categoria/zona, orden vencen_pronto, headers y vacía', async () => {
		const r = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ username: U, email: `${U}@ejemplo.com`, password: P, first_name: 'P21', last_names: ['Feed'], acepta_terminos: true, mayor_13: true })
		});
		expect(r.status).toBe(201);
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: U, password: P })
		});
		cookie = (l.headers.get('set-cookie') ?? '').split(';')[0];
		expect(cookie).toBeTruthy();
		const auth = { 'content-type': 'application/json', cookie };
		for (const t of ['P21 A', 'P21 B']) {
			const p = await req('/postas', {
				method: 'POST',
				headers: { ...auth, 'Idempotency-Key': crypto.randomUUID() },
				body: JSON.stringify({ categoria: 'propuesta', titulo: `${t} ${suf}`, zone: Z })
			});
			expect(p.status).toBe(201);
		}
		// filtro categoría
		const fc = await req(`/feed?categoria=propuesta&limit=5&offset=0`);
		expect(fc.status).toBe(200);
		expect(fc.headers.get('x-total-count')).toBeTruthy();
		expect(fc.headers.get('x-has-more')).toBeTruthy();
		expect(Array.isArray(fc.body)).toBe(true);
		expect((fc.body as Array<{ categoria: string }>).length).toBeGreaterThan(0);
		expect((fc.body as Array<{ categoria: string }>).every((i) => i.categoria === 'propuesta')).toBe(true);
		// filtro zona
		const fz = await req(`/feed?zona=${encodeURIComponent(Z)}&limit=5&offset=0`);
		expect(fz.status).toBe(200);
		expect((fz.body as Array<{ zone: string | null }>).every((i) => i.zone === Z)).toBe(true);
		// orden vencen_pronto (alias con guion bajo de la card) + guion
		const o1 = await req('/feed?orden=vencen_pronto&limit=5&offset=0');
		expect(o1.status).toBe(200);
		const o2 = await req('/feed?orden=vencen-pronto&limit=5&offset=0');
		expect(o2.status).toBe(200);
		expect(JSON.stringify(o1.body)).toBe(JSON.stringify(o2.body));
		// orden real: vencen_pronto por expires_at asc, nuevas por created_at desc
		const esOrd = (a: { expires_at: string | null; created_at: string }) =>
			`${a.expires_at ?? 'zzzz'}|${a.created_at}`;
		const vo = o1.body as Array<{ expires_at: string | null; created_at: string }>;
		expect([...vo].sort((x, y) => (esOrd(x) < esOrd(y) ? -1 : 1))).toEqual(vo);
		// orden por defecto = nuevas
		const d = await req('/feed?limit=5&offset=0');
		expect(d.status).toBe(200);
		const dn = d.body as Array<{ created_at: string }>;
		expect([...dn].sort((x, y) => (x.created_at < y.created_at ? 1 : -1))).toEqual(dn);
		// sin resultados: lista vacía con headers
		const v = await req(`/feed?zona=${encodeURIComponent('Zona inexistente ' + suf)}`);
		expect(v.status).toBe(200);
		expect(v.body).toEqual([]);
		expect(v.headers.get('x-total-count')).toBe('0');
		expect(v.headers.get('x-has-more')).toBe('false');
	});
});
