// Criterios CA-FUND-02-01..04 contra DB real: consumo único, concurrencia,
// revocación de familia y reloj inyectable. Skip sin TEST_PG_DB.
// TYPE: Functional — tests de aceptación de FUND-02 (emisión y consumo).
import { describe, test, expect, beforeAll, afterEach } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';
import {
	consumirLargo,
	emitir,
	fijarReloj,
	restablecerReloj,
	revocarFamilia,
	buscarLargo
} from '../src/modules/auth/services/tokens.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;
const USER_ID = '00000000-0000-4000-8000-0000000000f2';

beforeAll(async () => {
	if (!HAS_DB) return;
	await orm().execute(sql`DELETE FROM users WHERE id = ${USER_ID}::uuid`);
	await orm().execute(
		sql`INSERT INTO users (id, username, email, pass_hash, role_id) VALUES (${USER_ID}::uuid, 'fund02_test', 'fund02_test@ejemplo.com', 'x', (SELECT id FROM roles WHERE name = 'user' LIMIT 1))`
	);
});

afterEach(async () => {
	restablecerReloj();
	if (!HAS_DB) return;
	await orm().execute(sql`DELETE FROM tokens WHERE user_id = ${USER_ID}::uuid`);
});

describe('FUND-02 emisión y consumo', () => {
	gate('CA-FUND-02-01: consumir dos veces; la segunda falla con el mismo error', async () => {
		const t = await emitir({ userId: USER_ID, kind: 'recovery', ttlSecs: 600 });
		await consumirLargo('recovery', t.crudo);
		let msg2 = '';
		try {
			await consumirLargo('recovery', t.crudo);
		} catch (e) {
			msg2 = e instanceof Error ? e.message : String(e);
		}
		let msgInexistente = '';
		try {
			await consumirLargo('recovery', 'valor-que-no-existe-xyz');
		} catch (e) {
			msgInexistente = e instanceof Error ? e.message : String(e);
		}
		expect(msg2).toBe(msgInexistente);
	});

	gate('CA-FUND-02-02: dos consumos concurrentes; exactamente uno gana', async () => {
		const t = await emitir({ userId: USER_ID, kind: 'recovery', ttlSecs: 600 });
		const resultados = await Promise.allSettled([
			consumirLargo('recovery', t.crudo),
			consumirLargo('recovery', t.crudo)
		]);
		const ok = resultados.filter((r) => r.status === 'fulfilled').length;
		expect(ok).toBe(1);
	});

	gate('CA-FUND-02-03: revocar una familia invalida todos sus tokens', async () => {
		const a = await emitir({ userId: USER_ID, kind: 'session', ttlSecs: 3600 });
		const fam = a.familyId!;
		const b = await emitir({ userId: USER_ID, kind: 'session', ttlSecs: 3600, familyId: fam });
		await revocarFamilia(fam);
		for (const crudo of [a.crudo, b.crudo]) {
			let fallo = false;
			try {
				await buscarLargo(crudo);
			} catch {
				fallo = true;
			}
			expect(fallo).toBe(true);
		}
		// Familia inexistente: no hace nada, sin error.
		await revocarFamilia('00000000-0000-4000-8000-ffffffffffff');
	});

	gate('CA-FUND-02-04: reloj inyectado vence un token sin esperar', async () => {
		const t = await emitir({ userId: USER_ID, kind: 'recovery', ttlSecs: 600 });
		fijarReloj(() => Date.now() + 3600_000);
		let fallo = false;
		try {
			await consumirLargo('recovery', t.crudo);
		} catch {
			fallo = true;
		}
		expect(fallo).toBe(true);
	});
});
