// TYPE: Functional — tests de aceptación de SOC-09 (tabla única de mensajes).
// ROLE: Verificar unicidad del par de conversación sin importar el orden.
// RESPONSIBILITY: Probar CHECK a_id<b_id y unicidad (a_id,b_id) a nivel SQL.
// MAIN OPERATION: soc09 corre inserts directos contra TEST_PG_DB.
import { describe, expect, test, beforeAll } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

const A = '00000000-0000-4000-8000-00000000ac01';
const B = '00000000-0000-4000-8000-00000000ac02';

beforeAll(async () => {
	if (!HAS_DB) return;
	await orm().execute(sql`DELETE FROM conversaciones WHERE a_id IN (${A}::uuid, ${B}::uuid) OR b_id IN (${A}::uuid, ${B}::uuid)`);
	for (const [id, u] of [[A, 'soc09_a'], [B, 'soc09_b']] as const) {
		await orm().execute(sql`DELETE FROM users WHERE id = ${id}::uuid`);
		await orm().execute(
			sql`INSERT INTO users (id, username, email, pass_hash, role_id) VALUES (${id}::uuid, ${u}, ${u + '@ejemplo.com'}, 'x', (SELECT id FROM roles WHERE name = 'user' LIMIT 1))`
		);
	}
	await orm().execute(sql`DELETE FROM conversaciones WHERE a_id = ${A}::uuid AND b_id = ${B}::uuid`);
});

describe('SOC-09 tabla única de mensajes', () => {
	gate('CA-SOC-09-01: el par de una conversación es único sin importar el orden (CU-SOC-09-01)', async () => {
		const [x, y] = A < B ? [A, B] : [B, A];
		await orm().execute(sql`INSERT INTO conversaciones (a_id, b_id) VALUES (${x}::uuid, ${y}::uuid) ON CONFLICT DO NOTHING`);
		// Mismo par en orden invertido viola el CHECK de orden (a_id < b_id).
		let invertidoFalla = false;
		try {
			await orm().execute(sql`INSERT INTO conversaciones (a_id, b_id) VALUES (${y}::uuid, ${x}::uuid)`);
		} catch {
			invertidoFalla = true;
		}
		expect(invertidoFalla).toBe(true);
		// Duplicado en orden canónico viola la unicidad.
		let duplicadoFalla = false;
		try {
			await orm().execute(sql`INSERT INTO conversaciones (a_id, b_id) VALUES (${x}::uuid, ${y}::uuid)`);
		} catch {
			duplicadoFalla = true;
		}
		expect(duplicadoFalla).toBe(true);
	});
});
