// TYPE: Functional
// ROLE: Aceptación FUND-08 (guard de rol en todo /admin/*).
// RESPONSIBILITY: Verificar 403 con usuario común y 401 sin sesión en cada ruta /admin/*.
// MAIN OPERATION: suite bun:test contra TEST_PG_DB=posta_test con helpers registrar/loguear.

import { describe, expect, test } from 'bun:test';
import { HAS_DB, registrar, loguear, req, sufijo } from './helpers.ts';

const gate = HAS_DB ? test : test.skip;
const NUL = '00000000-0000-0000-0000-000000000000';
const JH = { 'content-type': 'application/json' } as Record<string, string>;

describe('FUND-08 guard de rol', () => {
	gate('CA-FUND-08-01: usuario común recibe 403 en cada ruta /admin/*; sin sesión 401 antes que 403', async () => {
		const s = sufijo();
		const u = await registrar(`fund08u_${s}`);
		const c = await loguear(u.username);
		const gets = ['/admin/users', '/admin/reportes', '/admin/moderacion', '/admin/auditoria'];
		for (const p of gets) {
			const r = await c.llamar(p);
			expect(r.status).toBe(403);
			const anon = await req(p);
			expect(anon.status).toBe(401);
		}
		const muts: Array<[string, string, unknown?]> = [
			[`/admin/users/${NUL}/rol`, 'PATCH', { role: 'user' }],
			[`/admin/users/${NUL}`, 'DELETE'],
			[`/admin/users/${NUL}/restaurar`, 'PATCH', {}],
			[`/admin/reportes/${NUL}`, 'PATCH', { estado: 'revisado' }],
			['/admin/moderacion/actuar', 'POST', { objeto_tipo: 'posta', objeto_id: NUL, accion: 'nada' }],
			['/admin/moderacion/levantar', 'POST', { objeto_tipo: 'posta', objeto_id: NUL }],
			['/admin/categorias', 'POST', { slug: `f08_${s}`, label_es: 'F08' }],
			[`/admin/categorias/${NUL}/desactivar`, 'PATCH', {}],
		];
		for (const [p, m, b] of muts) {
			const r = await c.llamar(p, {
				method: m,
				headers: JH,
				body: b === undefined ? undefined : JSON.stringify(b),
			});
			expect(r.status).toBe(403);
			const anon = await req(p, {
				method: m,
				headers: JH,
				body: b === undefined ? undefined : JSON.stringify(b),
			});
			expect(anon.status).toBe(401);
		}
	});
});
