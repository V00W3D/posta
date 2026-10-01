// TYPE: Functional
// ROLE: Tests AUTH-15 (cambio de email con código al nuevo).
// RESPONSIBILITY: Probar que el anterior sigue vigente hasta confirmar, 409 duplicado y código al nuevo.
// MAIN OPERATION: pedir/confirmar cambio de email — falla si (400 código, 409 duplicado).

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, sufijo, CLAVE } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { users, tokens } from '../src/schema.ts';
import { and, eq, isNull } from 'drizzle-orm';
import { emitir } from '../src/modules/auth/services/tokens.ts';

const DB = HAS_DB ? describe : describe.skip;

DB('AUTH-15 cambio de email', () => {
	test('CA-AUTH-15-01: el anterior sigue vigente hasta confirmar; código incorrecto no cambia; 409 duplicado', async () => {
		const s = sufijo();
		const a = await registrar(`cmail15a${s}`);
		const b = await registrar(`cmail15b${s}`);
		const ca = await loguear(a.username);
		const nuevo = `nuevo15${s}@ejemplo.com`;

		// Pedir el cambio: 200 y el email anterior sigue vigente.
		const pedido = await ca.llamar('/me/email/cambiar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: CLAVE, email: nuevo })
		});
		expect(pedido.status).toBe(200);
		let filas = await orm().select({ email: users.email }).from(users).where(eq(users.id, a.user_id)).limit(1);
		expect(filas[0]!.email).toBe(a.email);
		// El código queda atado al email nuevo (se envía al nuevo, no al anterior).
		const toks = await orm()
			.select()
			.from(tokens)
			.where(and(eq(tokens.userId, a.user_id), eq(tokens.kind, 'email_change' as never), isNull(tokens.revokedAt)));
		expect(toks.length).toBeGreaterThan(0);
		expect(toks[toks.length - 1]!.payload).toBe(nuevo);

		// Código incorrecto: sin cambio, anterior vigente.
		const mal = await ca.llamar('/me/email/confirmar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code: '000000' })
		});
		expect(mal.status).toBe(400);
		filas = await orm().select({ email: users.email }).from(users).where(eq(users.id, a.user_id)).limit(1);
		expect(filas[0]!.email).toBe(a.email);

		// Email ya usado por otro: 409.
		const dup = await ca.llamar('/me/email/cambiar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: CLAVE, email: b.email })
		});
		expect(dup.status).toBe(409);
		filas = await orm().select({ email: users.email }).from(users).where(eq(users.id, a.user_id)).limit(1);
		expect(filas[0]!.email).toBe(a.email);

		// Confirmar con código conocido: el email se actualiza y queda sin verificar.
		const emitido = await emitir({ userId: a.user_id, kind: 'email_change', ttlSecs: 900, payload: nuevo, codigo: '123456' });
		expect(emitido.crudo).toBe('123456');
		const ok = await ca.llamar('/me/email/confirmar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code: '123456' })
		});
		expect(ok.status).toBe(200);
		expect((ok.body as { email: string }).email).toBe(nuevo);
		const perf = await orm()
			.select({ email: users.email, vemail: users.vemail })
			.from(users)
			.where(eq(users.id, a.user_id))
			.limit(1);
		expect(perf[0]!.email).toBe(nuevo);
		expect(perf[0]!.vemail).toBeNull();
	});
});
