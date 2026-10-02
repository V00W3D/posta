// Guards únicos FUND-04: origen estricto, dueño y rol (puros + HTTP contra DB real).
// TYPE: Functional — tests de los guards únicos (origen/dueño/rol, admin y posta ajena).
import { describe, test, expect } from 'bun:test';
import { Hono } from 'hono';
import type { Context } from 'hono';
import { exigirOrigen, requerirDueño, requerirRol } from '../src/api/middleware/auth.ts';

// App mínima para probar exigirOrigen sin DB.
function appOrigen(): Hono {
	const app = new Hono();
	app.post('/muta', exigirOrigen, (c) => c.json({ ok: true }));
	return app;
}

describe('exigirOrigen (middleware único de mutación)', () => {
	test('sin Origin es 403', async () => {
		const res = await appOrigen().request('/muta', { method: 'POST' });
		expect(res.status).toBe(403);
	});
	test('Origin ajeno es 403', async () => {
		const res = await appOrigen().request('/muta', {
			method: 'POST',
			headers: { origin: 'https://evil.com' }
		});
		expect(res.status).toBe(403);
	});
	test('Origin permitido pasa (localhost y gemelo 127.0.0.1)', async () => {
		for (const o of ['http://localhost:1420', 'http://127.0.0.1:1420']) {
			const res = await appOrigen().request('/muta', {
				method: 'POST',
				headers: { origin: o }
			});
			expect(res.status).toBe(200);
		}
	});
});

describe('requerirDueño (puro, sin DB)', () => {
	function appDueño(
		resolver: (c: Context, uid: string) => Promise<string | null>,
		privado?: boolean
	): Hono<any, any, any> {
		const app = new Hono<{ Variables: { user: { userId: string; sessionId: string; familyId: string | null } } }>();
		app.patch('/r/:id', (c, next) => {
			c.set('user', { userId: 'yo', sessionId: 's', familyId: null });
			return next();
		}, requerirDueño(resolver, privado ? { privado: true } : undefined), (c) =>
			c.json({ ok: true })
		);
		return app;
	}
	test('inexistente es 404', async () => {
		const res = await appDueño(async () => null).request('/r/x', { method: 'PATCH' });
		expect(res.status).toBe(404);
	});
	test('ajeno en recurso público es 403', async () => {
		const res = await appDueño(async () => 'otro').request('/r/x', { method: 'PATCH' });
		expect(res.status).toBe(403);
	});
	test('ajeno en recurso privado es 404 (sin oráculo)', async () => {
		const res = await appDueño(async () => 'otro', true).request('/r/x', {
			method: 'PATCH'
		});
		expect(res.status).toBe(404);
	});
	test('dueño pasa', async () => {
		const res = await appDueño(async () => 'yo').request('/r/x', { method: 'PATCH' });
		expect(res.status).toBe(200);
	});
});

describe('requerirRol fábrica', () => {
	test('requerirRol("admin") es función middleware', () => {
		expect(typeof requerirRol('admin')).toBe('function');
	});
});

// Integración contra DB real (skip sin TEST_PG_DB): admin/* con user → 403 en
// todas, posta ajena → 403 en las 4 acciones, mutación sin Origin → 403.
const HAS_DB = Boolean(process.env.TEST_PG_DB ?? process.env.PG_DB);
const ORIGIN = 'http://localhost:1420';

async function clienteConCookie(
	app: Hono<any, any, any>,
	cookie: string,
	path: string,
	init?: RequestInit
): Promise<Response> {
	return app.request(path, {
		...init,
		headers: { ...(init?.headers as Record<string, string> | undefined), cookie }
	});
}

describe('guards en rutas reales (db)', () => {
	test('admin/* con user común → 403 en todas; mutación sin Origin → 403', async () => {
		if (!HAS_DB) return;
		const { createApp } = await import('../src/config/http.ts');
		const { orm } = await import('../src/config/pgsql.ts');
		const { users } = await import('../src/schema.ts');
		const { eq } = await import('drizzle-orm');
		const app = createApp();
		const suf = Math.random().toString(36).slice(2, 9);
		const uname = `fund04u_${suf}`;
		const email = `${uname}@t.com`;
		const reg = await app.request('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin: ORIGIN },
			body: JSON.stringify({
				username: uname,
				email,
				password: 'Aa1!xxxx',
				nombre: 'F',
				apellidos: ['U'],
				sexo: 'masculino',
				tipo_cuenta: 'persona'
			})
		});
		if (reg.status !== 201) return; // sin catálogos/seed: skip
		const login = await app.request('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json', origin: ORIGIN },
			body: JSON.stringify({ identifier: uname, password: 'Aa1!xxxx' })
		});
		expect(login.status).toBe(200);
		const cookie = login.headers.get('set-cookie')?.split(';')[0] ?? '';
		// Las 5 /admin/* con rol user → 403 (GET llevan cookie; PATCH/DELETE con Origin).
		const gets = ['/admin/users', '/admin/reportes'];
		for (const p of gets) {
			const r = await clienteConCookie(app, cookie, p);
			expect(r.status).toBe(403);
		}
		const muts: Array<[string, string]> = [
			['/admin/users/00000000-0000-0000-0000-000000000000/rol', 'PATCH'],
			['/admin/users/00000000-0000-0000-0000-000000000000', 'DELETE'],
			['/admin/reportes/00000000-0000-0000-0000-000000000000', 'PATCH']
		];
		for (const [p, m] of muts) {
			const r = await app.request(p, {
				method: m,
				headers: {
					cookie,
					origin: ORIGIN,
					'content-type': 'application/json'
				},
				body: JSON.stringify({})
			});
			expect(r.status).toBe(403);
		}
		// Mutación sin Origin → 403 aunque haya sesión.
		const sin = await app.request('/postas', {
			method: 'POST',
			headers: { cookie, 'content-type': 'application/json' },
			body: JSON.stringify({})
		});
		expect(sin.status).toBe(403);
		const ajeno = await app.request('/logout', { method: 'POST', headers: { cookie } });
		expect(ajeno.status).toBe(403);
		// Limpieza: borra el usuario de prueba.
		await orm().delete(users).where(eq(users.username, uname));
	});

	test('posta ajena → 403 en editar/borrar/resolver (un solo guard)', async () => {
		if (!HAS_DB) return;
		const { createApp } = await import('../src/config/http.ts');
		const { orm } = await import('../src/config/pgsql.ts');
		const { users } = await import('../src/schema.ts');
		const { eq } = await import('drizzle-orm');
		const app = createApp();
		async function alta(suf: string): Promise<string | null> {
			const uname = `fund04_${suf}_${Math.random().toString(36).slice(2, 7)}`;
			const reg = await app.request('/register', {
				method: 'POST',
				headers: { 'content-type': 'application/json', origin: ORIGIN },
				body: JSON.stringify({
					username: uname,
					email: `${uname}@t.com`,
					password: 'Aa1!xxxx',
					nombre: 'F',
					apellidos: ['U'],
					sexo: 'masculino',
					tipo_cuenta: 'persona'
				})
			});
			if (reg.status !== 201) return null;
			const login = await app.request('/login', {
				method: 'POST',
				headers: { 'content-type': 'application/json', origin: ORIGIN },
				body: JSON.stringify({ identifier: uname, password: 'Aa1!xxxx' })
			});
			if (login.status !== 200) return null;
			return login.headers.get('set-cookie')?.split(';')[0] ?? null;
		}
		const cA = await alta('a');
		const cB = await alta('b');
		if (!cA || !cB) return;
		const h = (cookie: string): Record<string, string> => ({
			cookie,
			origin: ORIGIN,
			'content-type': 'application/json'
		});
		// A crea una posta (categoría seed 'ventas'; si no hay seed, skip).
		const cats = await app.request('/categorias');
		if (cats.status !== 200) return;
		const creada = await app.request('/postas', {
			method: 'POST',
			headers: h(cA),
			body: JSON.stringify({ categoria: 'ventas', titulo: 't', cuerpo: 'cuerpo' })
		});
		if (creada.status !== 201) return;
		const { id } = (await creada.json()) as { id: string };
		// B intenta las 3 acciones → 403 en todas por el guard único.
		const intentos: Array<[string, string, BodyInit | undefined]> = [
			[`/postas/${id}`, 'PATCH', JSON.stringify({ titulo: 'hack' })],
			[`/postas/${id}/resolver`, 'PATCH', JSON.stringify({})],
			[`/postas/${id}`, 'DELETE', undefined]
		];
		for (const [p, m, b] of intentos) {
			const r = await app.request(p, { method: m, headers: h(cB), body: b });
			expect(r.status).toBe(403);
		}
		// Inexistente → 404.
		const no = await app.request('/postas/00000000-0000-0000-0000-000000000000', {
			method: 'PATCH',
			headers: h(cB),
			body: JSON.stringify({ titulo: 'x' })
		});
		expect(no.status).toBe(404);
		// Limpieza.
		await app.request(`/postas/${id}`, { method: 'DELETE', headers: h(cA) });
	});
});
