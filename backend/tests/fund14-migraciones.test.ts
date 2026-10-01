// TYPE: Functional
// ROLE: Tests de aceptación FUND-14 (migraciones y control de drift).
// RESPONSIBILITY: Probar CA-FUND-14-01 (migrate en base vacía) y CA-FUND-14-02 (drift falla ante diferencias).
// MAIN OPERATION: bun test tests/fund14-migraciones.test.ts con PG local (usa DBs temporales, nunca posta/posta_test).

import { describe, expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import postgres from 'postgres';

const RAIZ = join(import.meta.dir, '..');
const SCHEMA = join(RAIZ, 'src', 'schema.ts');
const TMP_DB = 'posta_fund14_tmp';

const URL_BASE = 'postgres://posta@127.0.0.1:5432/postgres';

function sqlAdmin() {
	return postgres(URL_BASE, { max: 1 });
}

describe('FUND-14: migraciones y drift', () => {
	test('CA-FUND-14-01: db:migrate en base vacía deja todas las tablas', async () => {
		const admin = sqlAdmin();
		try {
			await admin.unsafe(`DROP DATABASE IF EXISTS ${TMP_DB}`);
			await admin.unsafe(`CREATE DATABASE ${TMP_DB} OWNER posta`);
		} finally {
			await admin.end();
		}
		try {
			execFileSync('bun', ['run', 'src/config/migrate.ts'], {
				cwd: RAIZ,
				env: { ...process.env, PG_USER: 'posta', PG_DB: TMP_DB },
				stdio: 'pipe',
				timeout: 180000
			});
			const tmp = postgres(`postgres://posta@127.0.0.1:5432/${TMP_DB}`, { max: 1 });
			try {
				const tablas =
					await tmp`select count(*)::int as n from information_schema.tables where table_schema='public' and table_type='BASE TABLE'`;
				expect(tablas[0].n).toBeGreaterThanOrEqual(30);
				// Re-correr es idempotente (el migrador registra lo aplicado).
				execFileSync('bun', ['run', 'src/config/migrate.ts'], {
					cwd: RAIZ,
					env: { ...process.env, PG_USER: 'posta', PG_DB: TMP_DB },
					stdio: 'pipe',
					timeout: 180000
				});
			} finally {
				await tmp.end();
			}
		} finally {
			const admin2 = sqlAdmin();
			try {
				await admin2.unsafe(`DROP DATABASE IF EXISTS ${TMP_DB}`);
			} finally {
				await admin2.end();
			}
		}
	}, 240000);

	test('CA-FUND-14-02: db:drift pasa sin diferencias y falla ante una diferencia', async () => {
		const envDrift = { ...process.env, PG_USER: 'posta', PG_DB: 'posta' };
		const correr = () =>
			execFileSync('bun', ['run', 'db:drift'], { cwd: RAIZ, env: envDrift, stdio: 'pipe', timeout: 180000 });
		// Árbol limpio: sale 0.
		correr();

		// Diferencia sintética: columna solo en schema.ts → debe fallar.
		// Se corre como subproceso (igual que CI) porque el proceso bun
		// cachea el módulo schema.ts y no vería el cambio en caliente.
		const original = readFileSync(SCHEMA, 'utf8');
		try {
			writeFileSync(
				SCHEMA,
				original.replace(
					"icon: text('icon').notNull(),",
					"icon: text('icon').notNull(),\n\t__driftProbe: text('__drift_probe__'),"
				)
			);
			let salida = '';
			try {
				correr();
			} catch (err) {
				salida = String((err as { stdout?: Buffer }).stdout ?? '') + String(err);
			}
			expect(salida).toContain('__drift_probe__');
		} finally {
			writeFileSync(SCHEMA, original);
		}
		// Tras restaurar: sale 0 de nuevo.
		correr();
	}, 240000);
});
