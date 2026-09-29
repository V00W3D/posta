// Reportes + cuentas empresariales (contratos con DB real, skip sin TEST_PG_DB).
// TYPE: Functional — tests de reporte idempotente/401/400, admin 403/200 y tipo_cuenta.
import { describe, test, expect, beforeAll } from 'bun:test';
import { createApp } from '../src/config/http.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;
const app = createApp();
const suf = Math.random().toString(36).slice(2, 8);

async function req(path: string, init: RequestInit = {}) {
	const res = await app.request(path, {
		...init,
		headers: { origin: 'http://localhost:1420', ...((init.headers as Record<string, string>) ?? {}) }
	});
	let body: unknown = null;
	try {
		body = await res.json();
	} catch {
		body = null;
	}
	return { status: res.status, body, headers: res.headers };
}

function cookieOf(r: { headers: Headers }): string {
	return r.headers.get("set-cookie")?.split(";")[0] ?? "";
}

describe('reportes + empresas (db)', () => {
	let cookie = '';
	let adminCookie = '';
	const U = `rep_${suf}`;
	const UE = `emp_${suf}`;
	const P = 'Clave1234!';
	let postaId = '';
	gate('register persona default + empresa', async () => {
		const r = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ username: U, email: `${U}@ejemplo.com`, password: P, first_name: 'Rep', last_names: ['Test'] })
		});
		expect(r.status).toBe(201);
		const e = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ username: UE, email: `${UE}@ejemplo.com`, password: P, first_name: 'Emp', last_names: ['Test'], tipo_cuenta: 'empresa' })
		});
		expect(e.status).toBe(201);
		const bad = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ username: `x_${suf}`, email: `x_${suf}@ejemplo.com`, password: P, first_name: 'X', last_names: ['Y'], tipo_cuenta: 'robot' })
		});
		expect(bad.status).toBe(400);
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identity: U, password: P })
		});
		cookie = cookieOf(l);
		const p = await req('/postas', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie, 'Idempotency-Key': crypto.randomUUID() },
			body: JSON.stringify({ categoria: 'propuesta', titulo: `Rep ${suf}`, zone: `Zona ${suf}` })
		});
		expect(p.status).toBe(201);
		postaId = (p.body as { id: string }).id;
	});
	gate('perfil expone tipo_cuenta y feed trae tipo_cuenta', async () => {
		const pp = await req(`/usuarios/${U}/perfil`);
		expect(pp.status).toBe(200);
		expect((pp.body as Record<string, unknown>)['tipo_cuenta']).toBe('persona');
		const pe = await req(`/usuarios/${UE}/perfil`);
		expect((pe.body as Record<string, unknown>)['tipo_cuenta']).toBe('empresa');
		const f = await req(`/feed?zona=${encodeURIComponent(`Zona ${suf}`)}`, { headers: { cookie } });
		const item = (f.body as Array<Record<string, unknown>>).find((i) => i['id'] === postaId);
		expect(item?.['tipo_cuenta']).toBe('persona');
	});
	gate('401 sin sesión y 400 motivo inválido', async () => {
		const s = await req(`/postas/${postaId}/reportar`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ motivo: 'spam' })
		});
		expect(s.status).toBe(401);
		const auth = { 'content-type': 'application/json', cookie };
		const v = await req(`/postas/${postaId}/reportar`, { method: 'POST', headers: auth, body: JSON.stringify({ motivo: '' }) });
		expect(v.status).toBe(400);
		const largo = await req(`/postas/${postaId}/reportar`, { method: 'POST', headers: auth, body: JSON.stringify({ motivo: 'x'.repeat(201) }) });
		expect(largo.status).toBe(400);
	});
	gate('reporte idempotente 201/200 y 404 sin oráculo', async () => {
		const auth = { 'content-type': 'application/json', cookie };
		const r1 = await req(`/postas/${postaId}/reportar`, { method: 'POST', headers: auth, body: JSON.stringify({ motivo: 'spam' }) });
		expect(r1.status).toBe(201);
		const r2 = await req(`/postas/${postaId}/reportar`, { method: 'POST', headers: auth, body: JSON.stringify({ motivo: 'spam' }) });
		expect(r2.status).toBe(200);
		const nf = await req(`/postas/${crypto.randomUUID()}/reportar`, { method: 'POST', headers: auth, body: JSON.stringify({ motivo: 'spam' }) });
		expect(nf.status).toBe(404);
	});
	gate('admin 403 para user y 200 + allowlist para admin', async () => {
		const auth = { cookie };
		const f = await req('/admin/reportes', { headers: auth });
		expect(f.status).toBe(403);
		// promueve: el seed deja un admin; lo buscamos por login de env
		const au = process.env.SEED_ADMIN_USER ?? 'admin';
		const ap = process.env.SEED_ADMIN_PASS ?? '';
		if (!ap) return;
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identity: au, password: ap })
		});
		adminCookie = cookieOf(l);
		const ah = { 'content-type': 'application/json', cookie: adminCookie };
		const li = await req('/admin/reportes', { headers: { cookie: adminCookie } });
		expect(li.status).toBe(200);
		const fila = (li.body as Array<Record<string, unknown>>)[0] as Record<string, unknown>;
		expect(fila['posta_id']).toBeTruthy();
		expect(fila['reporter_username']).toBeTruthy();
		const bad = await req(`/admin/reportes/${fila['id']}`, { method: 'PATCH', headers: ah, body: JSON.stringify({ estado: 'borrado' }) });
		expect(bad.status).toBe(400);
		const ok = await req(`/admin/reportes/${fila['id']}`, { method: 'PATCH', headers: ah, body: JSON.stringify({ estado: 'revisado' }) });
		expect(ok.status).toBe(200);
		expect((ok.body as Record<string, unknown>)['estado']).toBe('revisado');
		const fu = await req(`/admin/reportes/${fila['id']}`, { method: 'PATCH', headers: auth });
		expect([401, 403].includes(fu.status)).toBe(true);
	});
});

beforeAll(() => {
	if (!HAS_DB) console.log('skip db: falta TEST_PG_DB');
});
