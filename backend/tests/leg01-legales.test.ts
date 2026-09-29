// TYPE: Functional
// ROLE: Aceptación de LEG-01 (legales + consentimiento versionado).
// RESPONSIBILITY: Probar docs públicos, 400 sin aceptación y re-aceptación tras subir versión.
// MAIN OPERATION: cada test pega a /terminos|/privacidad|/normas|/register|/login|/me/terminos con DB real.

// Solo corre contra TEST_PG_DB=posta_test (los helpers ya lo gatean).
import { describe, test, expect } from 'bun:test';
import { eq } from 'drizzle-orm';
import { req, HAS_DB, sufijo, _resetRateLimits, cookieDe } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { users } from '../src/schema.ts';
import { LEGALES_VERSION, LEGALES_AVISO } from '../src/modules/legales/contenido.ts';
import { _resetIdem } from '../src/utils/idempotencia.ts';

const gate = HAS_DB ? test : test.skip;

const base = (suf: string) => ({
	username: `leg_${suf}`,
	email: `leg_${suf}@ejemplo.com`,
	password: 'Clave1234!',
	first_name: 'Legi',
	last_names: ['Stas'],
	acepta_terminos: true,
	mayor_13: true
});

describe('LEG-01 legales y consentimiento (db)', () => {
	gate('docs públicos sin sesión: version, vigencia, aviso provisorio y cuerpo', async () => {
		for (const p of ['/terminos', '/privacidad', '/normas']) {
			const r = await req(p);
			expect(r.status).toBe(200);
			const b = r.body as { version: string; vigencia: string; aviso: string; titulo: string; cuerpo: string };
			expect(b.version).toBe(LEGALES_VERSION);
			expect(b.vigencia).toBeTruthy();
			expect(b.aviso).toBe(LEGALES_AVISO);
			expect(b.titulo).toBeTruthy();
			expect(b.cuerpo.length).toBeGreaterThan(50);
		}
	});

	gate('register sin acepta_terminos da 400 con el campo; sin mayor_13 también', async () => {
		_resetRateLimits();
		_resetIdem();
		const { acepta_terminos: _a, ...sinAceptar } = base(sufijo());
		const r1 = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(sinAceptar)
		});
		expect(r1.status).toBe(400);
		expect(JSON.stringify(r1.body)).toMatch('acepta_terminos');
		const { mayor_13: _m, ...sinEdad } = base(sufijo());
		const r2 = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ ...sinEdad, acepta_terminos: true, mayor_13: false })
		});
		expect(r2.status).toBe(400);
		expect(JSON.stringify(r2.body)).toMatch('mayor_13');
	});

	gate('register feliz guarda terminos_version+at; login dice aceptados=true', async () => {
		_resetRateLimits();
		_resetIdem();
		const suf = sufijo();
		const r = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(base(suf))
		});
		expect(r.status).toBe(201);
		const userId = (r.body as { user_id: string }).user_id;
		const filas = await orm().select().from(users).where(eq(users.id, userId)).limit(1);
		expect(filas[0]!.terminosVersion).toBe(LEGALES_VERSION);
		expect(filas[0]!.terminosAt).toBeTruthy();
		_resetRateLimits();
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: `leg_${suf}`, password: 'Clave1234!' })
		});
		expect(l.status).toBe(200);
		expect((l.body as { terminos_aceptados: boolean }).terminos_aceptados).toBe(true);
	});

	gate('versión vieja en DB → login/me dicen aceptados=false; POST /me/terminos lo corrige', async () => {
		_resetRateLimits();
		_resetIdem();
		const suf = sufijo();
		const r = await req('/register', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(base(suf))
		});
		const userId = (r.body as { user_id: string }).user_id;
		await orm().update(users).set({ terminosVersion: '0.0.0' }).where(eq(users.id, userId));
		_resetRateLimits();
		const l = await req('/login', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ identifier: `leg_${suf}`, password: 'Clave1234!' })
		});
		expect(l.status).toBe(200);
		expect((l.body as { terminos_aceptados: boolean }).terminos_aceptados).toBe(false);
		const cookie = cookieDe(l);
		const me = await req('/auth/me', { headers: { cookie } });
		expect((me.body as { terminos_aceptados: boolean }).terminos_aceptados).toBe(false);
		const acc = await req('/me/terminos', {
			method: 'POST',
			headers: { 'content-type': 'application/json', cookie },
			body: JSON.stringify({ acepta_terminos: true, mayor_13: true })
		});
		expect(acc.status).toBe(200);
		const me2 = await req('/auth/me', { headers: { cookie } });
		expect((me2.body as { terminos_aceptados: boolean }).terminos_aceptados).toBe(true);
	});
});
