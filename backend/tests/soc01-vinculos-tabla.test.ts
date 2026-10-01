// TYPE: Functional — tests de aceptación de SOC-01 (tabla de vínculos).
// ROLE: Verificar invariantes de la tabla vinculos a nivel SQL.
// RESPONSIBILITY: Probar CHECK origen<>destino y unicidad (origen,destino,tipo).
// MAIN OPERATION: soc01 corre dos inserts directos contra TEST_PG_DB.
import { describe, expect, test, beforeAll } from 'bun:test';
import { sql } from 'drizzle-orm';
import { orm } from '../src/config/pgsql.ts';

const HAS_DB = Boolean(process.env.TEST_PG_DB);
const gate = HAS_DB ? test : test.skip;

const A = '00000000-0000-4000-8000-00000000aa01';
const B = '00000000-0000-4000-8000-00000000aa02';

beforeAll(async () => {
	if (!HAS_DB) return;
	for (const [id, u] of [[A, 'soc01_a'], [B, 'soc01_b']] as const) {
		await orm().execute(sql`DELETE FROM vinculos WHERE origen_id = ${id}::uuid OR destino_id = ${id}::uuid`);
		await orm().execute(sql`DELETE FROM users WHERE id = ${id}::uuid`);
		await orm().execute(
			sql`INSERT INTO users (id, username, email, pass_hash, role_id) VALUES (${id}::uuid, ${u}, ${u + '@ejemplo.com'}, 'x', (SELECT id FROM roles WHERE name = 'user' LIMIT 1))`
		);
	}
	await orm().execute(sql`DELETE FROM vinculos WHERE origen_id = ${A}::uuid AND destino_id = ${B}::uuid`);
});

describe('SOC-01 tabla de vínculos', () => {
	gate('CA-SOC-01-01: vínculo consigo misma falla (CU-SOC-01-01)', async () => {
		let fallo = false;
		try {
			await orm().execute(
				sql`INSERT INTO vinculos (origen_id, destino_id, tipo, estado) VALUES (${A}::uuid, ${A}::uuid, 'sigue', 'aceptado')`
			);
		} catch {
			fallo = true;
		}
		expect(fallo).toBe(true);
	});

	gate('CA-SOC-01-02: par (origen,destino,tipo) único; otro tipo pasa (CU-SOC-01-01)', async () => {
		await orm().execute(
			sql`INSERT INTO vinculos (origen_id, destino_id, tipo, estado) VALUES (${A}::uuid, ${B}::uuid, 'sigue', 'aceptado') ON CONFLICT DO NOTHING`
		);
		let duplicadoFalla = false;
		try {
			await orm().execute(
				sql`INSERT INTO vinculos (origen_id, destino_id, tipo, estado) VALUES (${A}::uuid, ${B}::uuid, 'sigue', 'aceptado')`
			);
		} catch {
			duplicadoFalla = true;
		}
		expect(duplicadoFalla).toBe(true);
		// Otro tipo con el mismo par sí se permite.
		await orm().execute(
			sql`INSERT INTO vinculos (origen_id, destino_id, tipo, estado) VALUES (${A}::uuid, ${B}::uuid, 'silencio', 'aceptado') ON CONFLICT DO NOTHING`
		);
		const filas = (await orm().execute(
			sql`SELECT tipo FROM vinculos WHERE origen_id = ${A}::uuid AND destino_id = ${B}::uuid`
		)) as unknown as Array<{ tipo: string }>;
		expect(filas.map((f) => f.tipo).sort()).toEqual(['sigue', 'silencio']);
		await orm().execute(sql`DELETE FROM vinculos WHERE origen_id = ${A}::uuid AND destino_id = ${B}::uuid`);
	});
});
