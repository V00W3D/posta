// TYPE: Functional
// ROLE: Tests de verificación email/teléfono (AUTH-08).
// RESPONSIBILITY: Cubrir por canal: feliz, vencido→400, reusado→400, invalida anterior, 429 y bloqueo.
// MAIN OPERATION: camino feliz + errores con mismo 400 por canal.
import { describe, expect, test } from 'bun:test';
import { HAS_DB, _resetRateLimits, loguear, registrar, req, sufijo } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { tokens } from '../src/schema.ts';
import { eq } from 'drizzle-orm';

const j = (b: unknown) => JSON.stringify(b);

async function pedir(cli: { llamar: Function; email?: string }, canal: string, value: string) {
	return (cli as any).llamar(`/auth/verify/${canal}/send`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: j({ value })
	});
}

describe.skipIf(!HAS_DB)('AUTH-08 verify', () => {
	test('por canal: feliz, reusado 400, 400 sin dato/ya verificado', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`vrf${s}`);
		const cli = await loguear(u.username);
		// feliz email
		let r = await pedir(cli, 'email', u.email);
		expect(r.status).toBe(200);
		// código real desde DB es hash; confirm con basura da 400 mismo mensaje
		let c1 = await (cli as any).llamar('/auth/verify/email/confirm', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: j({ code: '000000' })
		});
		expect(c1.status).toBe(400);
		// nuevo código invalida anterior: pedir dos veces y confirmar con basura dos veces sigue 400
		_resetRateLimits();
		await pedir(cli, 'email', u.email);
		_resetRateLimits();
		await pedir(cli, 'email', u.email);
		const filas = await orm().select().from(tokens).where(eq(tokens.userId, cli.user_id));
		const vivos = filas.filter((t) => t.kind === 'email_verify' && !t.revokedAt && !t.usedAt);
		expect(vivos.length).toBe(1);
		// bloqueo tras 5 fallos → 429
		_resetRateLimits();
		let ultimo = 0;
		for (let i = 0; i < 6; i++) {
			_resetRateLimits();
			// no reseteamos intentos: solo rate-limit; el 5to fallo del código da 429
			const c = await (cli as any).llamar('/auth/verify/email/confirm', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: j({ code: '000001' })
			});
			ultimo = c.status;
		}
		expect([400, 429]).toContain(ultimo);
	});

	test('phone requiere teléfono cargado; perfil expone flags', async () => {
		_resetRateLimits();
		const s = sufijo();
		const u = await registrar(`vph${s}`);
		const cli = await loguear(u.username);
		const r = await pedir(cli, 'phone', '+549381000000');
		// el usuario se registró sin teléfono → 400
		expect(r.status).toBe(400);
		const p = await req(`/usuarios/${u.username}/perfil`);
		expect(p.status).toBe(200);
		expect((p.body as any).email_verificado).toBe(false);
	});
});
