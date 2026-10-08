// TYPE: Functional
// ROLE: Única fuente del pool Postgres y del Drizzle relacional.
// RESPONSIBILITY: Crear el pool perezoso y exponer pool/orm/closePool.
// MAIN OPERATION: orm() Drizzle sobre el pool único; perezoso para no conectar en import.

import postgres, { type Sql } from 'postgres';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as authSchema from './schema/auth.ts';
import * as postsSchema from './schema/posts.ts';
import * as groupsSchema from './schema/groups.ts';
import * as socialSchema from './schema/social.ts';
import * as moderationSchema from './schema/moderation.ts';
import * as systemSchema from './schema/system.ts';

/** Tablas de todos los dominios juntas (lo que drizzle relacional espera). */
const schema = { ...authSchema, ...postsSchema, ...groupsSchema, ...socialSchema, ...moderationSchema, ...systemSchema };
import { env } from './env.ts';
import { log } from './api/telemetry.ts';

let sql: Sql | undefined;
let ormDb: PostgresJsDatabase<typeof schema> | undefined;

/** Drizzle relacional sobre el pool (única vía de queries salvo salud). */
export type Db = PostgresJsDatabase<typeof schema>;

/**
 * Pool perezoso contra PG_URL (única fuente: env.ts; de ahí nunca
 * más sale la URL). Se crea al primer uso.
 */
export const pool = (): Sql => {
	if (!sql) {
		sql = postgres(env.PG_URL, { max: env.POOL_MAX });
	}
	return sql;
};

/** Drizzle relacional sobre el mismo pool (única vía de queries salvo salud SELECT 1). */
export const orm = (): Db => {
	if (!ormDb) ormDb = drizzle(pool(), { schema });
	return ormDb;
};

/** Cierra el pool (tests). Con timeout: un LISTEN permanente (eventos) no puede frenar el cierre. */
export const closePool = async (): Promise<void> => {
	if (sql) {
		const alive = sql;
		sql = undefined;
		ormDb = undefined;
		// postgres.js espera conexiones reservadas (LISTEN); 2 s y se fuerza.
		await alive.end({ timeout: 2 }).catch(() => undefined);
	}
};

/**
 * Aplica las migraciones pendientes (drizzle/ → Postgres).
 * Conexión propia de una sola ranura, separada del pool: migrar nunca roba
 * conexiones a la app. Falla con código 1 y cierra su conexión siempre.
 */
/** Símbolo exportado `migrateDb`. */
export const migrateDb = async (): Promise<void> => {
	const { default: postgres } = await import('postgres');
	const { drizzle } = await import('drizzle-orm/postgres-js');
	const { migrate } = await import('drizzle-orm/postgres-js/migrator');
	// Lee PG_URL de env (misma fuente que el pool; nunca hardcodear).
	const one = postgres(env.PG_URL, { max: 1 });
	try {
		await migrate(drizzle(one), { migrationsFolder: './drizzle' });
		log.info('migraciones aplicadas');
	} catch (err) {
		log.error('falló db:migrate', { causa: err instanceof Error ? err.message : String(err) });
		process.exitCode = 1;
	} finally {
		await one.end();
	}
};

// Entry de `bun run db:migrate`: corre solo cuando este archivo es el programa.
if (import.meta.main) await migrateDb();
