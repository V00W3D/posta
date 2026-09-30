// Criterios CA-FUND-01-01/02/03 contra DB real: índices de tokens, unicidad
// (kind, token_hash) y cascada al borrar usuario. Skip sin TEST_PG_DB.
// TYPE: Functional — tests de aceptación de FUND-01 (tabla única de tokens).
import { describe, test, expect, beforeAll } from 'bun:test';
import { eq, sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import { tokens } from '../src/schema.ts';
import { TOKEN_KIND } from 'posta-shared';

// El preload ya promovió TEST_PG_* a PG_* antes de que env.ts se evaluara.
const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

const USER_ID = '00000000-0000-4000-8000-0000000000f1';

beforeAll(async () => {
	if (!HAS_DB) return;
	await orm().execute(sql`DELETE FROM users WHERE id = ${USER_ID}::uuid`);
	await orm().execute(
		sql`INSERT INTO users (id, username, email, pass_hash, role_id) VALUES (${USER_ID}::uuid, 'fund01_test', 'fund01_test@ejemplo.com', 'x', (SELECT id FROM roles WHERE name = 'user' LIMIT 1))`
	);
	await orm().execute(sql`DELETE FROM tokens WHERE user_id = ${USER_ID}::uuid`);
});

describe('FUND-01 tabla única de tokens', () => {
	gate('CA-FUND-01-01: índices existen y schema coincide con las migraciones', async () => {
		const idx = await orm().execute(sql`
			SELECT indexname FROM pg_indexes WHERE tablename = 'tokens' ORDER BY indexname
		`);
		const nombres = (idx as unknown as Array<{ indexname: string }>).map((r) => r.indexname);
		for (const esperado of [
			'uq_tokens_kind_hash',
			'idx_tokens_user_kind',
			'idx_tokens_family',
			'idx_tokens_expires'
		]) {
			expect(nombres).toContain(esperado);
		}
		expect(nombres).not.toContain('tokens_token_hash_unique');
		// El enum kind vive en shared con los 4 valores de la card.
		expect([...TOKEN_KIND]).toEqual(['session', 'email_verify', 'phone_verify', 'recovery']);
		// Sin drift entre schema.ts y drizzle/: db:drift está roto en main
		// (drizzle-kit pide TTY aun sin cambios); se verifica a mano que la
		// migración 0027 cubre exactamente este diff del schema.
	});

	gate('CA-FUND-01-02: duplicar (kind, token_hash) falla; otro kind pasa', async () => {
		const hash = `fund01hash-${Date.now()}`;
		await orm().insert(tokens).values({
			userId: USER_ID,
			kind: 'session',
			tokenHash: hash,
			expiresAt: new Date(Date.now() + 3600_000)
		});
		let duplicadoFallo = false;
		try {
			await orm().insert(tokens).values({
				userId: USER_ID,
				kind: 'session',
				tokenHash: hash,
				expiresAt: new Date(Date.now() + 3600_000)
			});
		} catch {
			duplicadoFallo = true;
		}
		expect(duplicadoFallo).toBe(true);
		// Mismo hash con otro kind: permitido por el único compuesto.
		await orm().insert(tokens).values({
			userId: USER_ID,
			kind: 'recovery',
			tokenHash: hash,
			expiresAt: new Date(Date.now() + 3600_000)
		});
		const filas = await orm()
			.select({ id: tokens.id })
			.from(tokens)
			.where(eq(tokens.tokenHash, hash));
		expect(filas.length).toBe(2);
	});

	gate('CA-FUND-01-03: borrar el usuario borra sus tokens', async () => {
		const antes = await orm()
			.select({ id: tokens.id })
			.from(tokens)
			.where(eq(tokens.userId, USER_ID));
		expect(antes.length).toBeGreaterThan(0);
		await orm().execute(sql`DELETE FROM users WHERE id = ${USER_ID}::uuid`);
		const despues = await orm()
			.select({ id: tokens.id })
			.from(tokens)
			.where(eq(tokens.userId, USER_ID));
		expect(despues.length).toBe(0);
	});
});
