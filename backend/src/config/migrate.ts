// TYPE: Functional
// ROLE: Runner de migraciones versionadas de Drizzle (drizzle/ → Postgres).
// RESPONSIBILITY: Aplicar las migraciones pendientes y salir con código significativo.
// MAIN OPERATION: migrate() aplica drizzle/ con el migrador oficial postgres-js.

import { log } from './logger.ts';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { env } from './env.ts';

// Lee PG_URL de config/env.ts (misma fuente que el pool; nunca hardcodear).
const sql = postgres(env.PG_URL, { max: 1 });
const db = drizzle(sql);

try {
	await migrate(db, { migrationsFolder: './drizzle' });
	log.info('migraciones aplicadas');
} catch (err) {
	log.error('falló db:migrate', { causa: err instanceof Error ? err.message : String(err) });
	process.exitCode = 1;
} finally {
	await sql.end();
}
