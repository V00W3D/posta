// Criterios de aceptación FUND-01 contra DB real: emitir/consumir×2/vencido/
// revocado/familia, 5 intentos, nunca en claro. Skip sin TEST_PG_DB.
// TYPE: Functional — tests de aceptación de tokens.* contra DB real.
import { describe, test, expect, beforeAll } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { tokens } from '../src/schema.ts';
import {
	emitir,
	buscarLargo,
	buscarCodigo,
	consumir,
	revocarFamilia,
	revocarUsuario,
	limpiar
} from '../src/modules/auth/services/tokens.ts';

// El preload ya promovió TEST_PG_* a PG_* antes de que env.ts se evaluara.
const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

const USER_ID = '00000000-0000-4000-8000-000000000001';

async function crudoEnDb(crudo: string): Promise<boolean> {
	const porHash = await orm().select({ id: tokens.id }).from(tokens).where(eq(tokens.tokenHash, crudo)).limit(1);
	if (porHash.length > 0) return true;
	const porPayload = await orm().select({ id: tokens.id }).from(tokens).where(eq(tokens.payload, crudo)).limit(1);
	return porPayload.length > 0;
}

beforeAll(async () => {
	if (!HAS_DB) return;
	await orm().execute(sql`DELETE FROM users WHERE id = ${USER_ID}::uuid`);
	await orm().execute(
		sql`INSERT INTO users (id, username, email, pass_hash, role_id) VALUES (${USER_ID}::uuid, 'tok_test', 'tok_test@ejemplo.com', 'x', (SELECT id FROM roles WHERE name = 'user' LIMIT 1))`
	);
});

describe('tokens (db)', () => {
	gate('emitir + buscar largo; consumir dos veces (el segundo falla)', async () => {
		const e = await emitir({ userId: USER_ID, kind: 'session', ttlSecs: 3600 });
		expect(e.crudo.length).toBeGreaterThan(30);
		const row = await buscarLargo(e.crudo);
		expect(row.kind).toBe('session');
		await consumir(row.id);
		let fallo = 0;
		try {
			await consumir(row.id);
		} catch {
			fallo = 401;
		}
		expect(fallo).toBe(401);
		let buscarFalla = 0;
		try {
			await buscarLargo(e.crudo);
		} catch {
			buscarFalla = 401;
		}
		expect(buscarFalla).toBe(401);
	});

	gate('vencido y revocado dan el mismo error que inexistente', async () => {
		const e = await emitir({ userId: USER_ID, kind: 'session', ttlSecs: 3600 });
		await orm().execute(sql`UPDATE tokens SET expires_at = now() - INTERVAL '1 minute' WHERE id = ${e.id}::uuid`);
		for (const crudo of [e.crudo, 'no-existe-ni-ahí']) {
			let status = 0;
			try {
				await buscarLargo(crudo);
			} catch (err) {
				status = (err as { status?: number }).status ?? 401;
			}
			expect(status).toBe(401);
		}
		await revocarUsuario(USER_ID, 'session');
		let status = 0;
		try {
			await buscarLargo(e.crudo);
		} catch (err) {
			status = (err as { status?: number }).status ?? 401;
		}
		expect(status).toBe(401);
	});

	gate('revocar familia invalida toda la cadena', async () => {
		const a = await emitir({ userId: USER_ID, kind: 'session', ttlSecs: 3600 });
		const rowA = await buscarLargo(a.crudo);
		const b = await emitir({
			userId: USER_ID,
			kind: 'session',
			ttlSecs: 3600,
			familyId: rowA.familyId
		});
		await revocarFamilia(rowA.familyId!);
		for (const crudo of [a.crudo, b.crudo]) {
			let ok = true;
			try {
				await buscarLargo(crudo);
			} catch {
				ok = false;
			}
			expect(ok).toBe(false);
		}
	});

	gate('código: camino feliz, nuevo invalida el anterior, 5 intentos bloquean', async () => {
		const uno = await emitir({ userId: USER_ID, kind: 'verify_email', ttlSecs: 900, payload: 'a@x.com', codigo: '111111' });
		const dos = await emitir({ userId: USER_ID, kind: 'verify_email', ttlSecs: 900, payload: 'a@x.com', codigo: '222222' });
		// El anterior quedó invalidado: ni el correcto pasa.
		let viejoOk = true;
		try {
			await buscarCodigo(USER_ID, 'verify_email', '111111');
		} catch {
			viejoOk = false;
		}
		expect(viejoOk).toBe(false);
		const row = await buscarCodigo(USER_ID, 'verify_email', '222222');
		expect(row.id).toBe(dos.id);
		await consumir(row.id);
		expect(uno.crudo).toBe('111111');

		// Bloqueo tras 5 intentos fallidos.
		await emitir({ userId: USER_ID, kind: 'verify_phone', ttlSecs: 900, payload: '123456', codigo: '333333' });
		let ultimo = 0;
		for (let i = 0; i < 5; i++) {
			try {
				await buscarCodigo(USER_ID, 'verify_phone', '000000');
			} catch (err) {
				ultimo = (err as { status?: number }).status ?? 401;
			}
		}
		expect(ultimo).toBe(429);
		// Bloqueado: ni el correcto pasa.
		let bloqueadoOk = true;
		try {
			await buscarCodigo(USER_ID, 'verify_phone', '333333');
		} catch {
			bloqueadoOk = false;
		}
		expect(bloqueadoOk).toBe(false);
	});

	gate('un token nunca aparece en claro en la base', async () => {
		const e = await emitir({ userId: USER_ID, kind: 'recovery', ttlSecs: 3600 });
		expect(await crudoEnDb(e.crudo)).toBe(false);
		const c = await emitir({ userId: USER_ID, kind: 'verify_email', ttlSecs: 900, payload: 'b@x.com', codigo: '444444' });
		expect(await crudoEnDb('444444')).toBe(false);
		expect(c.crudo).toBe('444444');
	});

	gate('limpiar borra vencidos', async () => {
		const e = await emitir({ userId: USER_ID, kind: 'session', ttlSecs: 3600 });
		await orm().execute(sql`UPDATE tokens SET expires_at = now() - INTERVAL '1 minute' WHERE id = ${e.id}::uuid`);
		const n = await limpiar();
		expect(n).toBeGreaterThanOrEqual(1);
		const filas = await orm().select({ id: tokens.id }).from(tokens).where(eq(tokens.id, e.id));
		expect(filas.length).toBe(0);
	});
});
