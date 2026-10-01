// TYPE: Functional
// ROLE: Tests AUTH-16 (cambio de teléfono con código al nuevo).
// RESPONSIBILITY: Probar que el anterior sigue vigente hasta confirmar, 409 duplicado y código al nuevo.
// MAIN OPERATION: pedir/confirmar cambio de teléfono — falla si (400 código/clave, 409 duplicado).

import { describe, expect, test } from 'bun:test';
import { HAS_DB, loguear, registrar, sufijo, CLAVE } from './helpers.ts';
import { orm } from '../src/config/pgsql.ts';
import { users, tokens } from '../src/schema.ts';
import { and, eq, isNull } from 'drizzle-orm';
import { emitir } from '../src/modules/auth/services/tokens.ts';

const DB = HAS_DB ? describe : describe.skip;

DB('AUTH-16 cambio de teléfono', () => {
	test('CA-AUTH-16-01: el anterior sigue vigente hasta confirmar; código incorrecto no cambia; 409 duplicado', async () => {
		const s = sufijo();
		const a = await registrar(`ctel16a${s}`);
		const b = await registrar(`ctel16b${s}`);
		const cb = await loguear(b.username);
		const telB = `+5493816${String(Math.floor(Math.random() * 900000) + 100000)}`;
		const fijaB = await cb.llamar('/me/phone', {
			method: 'PATCH',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ phone: telB })
		});
		expect(fijaB.status).toBe(200);
		const ca = await loguear(a.username);
		const previas = await orm().select({ phone: users.phone }).from(users).where(eq(users.id, a.user_id)).limit(1);
		const anterior = previas[0]!.phone;
		const nuevo = `+5493817${String(Math.floor(Math.random() * 900000) + 100000)}`;

		// Pedir el cambio: 200 y el teléfono anterior sigue vigente.
		const pedido = await ca.llamar('/me/telefono', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: CLAVE, phone: nuevo })
		});
		expect(pedido.status).toBe(200);
		let filas = await orm().select({ phone: users.phone }).from(users).where(eq(users.id, a.user_id)).limit(1);
		expect(filas[0]!.phone).toBe(anterior);
		// El código queda atado al teléfono nuevo (se envía al nuevo, no al anterior).
		const toks = await orm()
			.select()
			.from(tokens)
			.where(and(eq(tokens.userId, a.user_id), eq(tokens.kind, 'phone_change' as never), isNull(tokens.revokedAt)));
		expect(toks.length).toBeGreaterThan(0);
		expect(toks[toks.length - 1]!.payload).toBe(nuevo);

		// Clave incorrecta: 400 sin emitir cambio.
		const malClave = await ca.llamar('/me/telefono', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: 'Mal12345!', phone: `+5493818${String(Math.floor(Math.random() * 900000) + 100000)}` })
		});
		expect(malClave.status).toBe(400);

		// Código incorrecto: sin cambio, anterior vigente.
		const mal = await ca.llamar('/me/telefono/confirmar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code: '000000' })
		});
		expect(mal.status).toBe(400);
		filas = await orm().select({ phone: users.phone }).from(users).where(eq(users.id, a.user_id)).limit(1);
		expect(filas[0]!.phone).toBe(anterior);

		// Teléfono ya usado por otro: 409.
		const dup = await ca.llamar('/me/telefono', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ password: CLAVE, phone: telB })
		});
		expect(dup.status).toBe(409);
		filas = await orm().select({ phone: users.phone }).from(users).where(eq(users.id, a.user_id)).limit(1);
		expect(filas[0]!.phone).toBe(anterior);

		// Confirmar con código conocido: el teléfono se actualiza y queda sin verificar.
		const emitido = await emitir({ userId: a.user_id, kind: 'phone_change', ttlSecs: 900, payload: nuevo, codigo: '123456' });
		expect(emitido.crudo).toBe('123456');
		const ok = await ca.llamar('/me/telefono/confirmar', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ code: '123456' })
		});
		expect(ok.status).toBe(200);
		expect((ok.body as { phone: string }).phone).toBe(nuevo);
		const perf = await orm()
			.select({ phone: users.phone, vphone: users.vphone })
			.from(users)
			.where(eq(users.id, a.user_id))
			.limit(1);
		expect(perf[0]!.phone).toBe(nuevo);
		expect(perf[0]!.vphone).toBeNull();
	});
});
