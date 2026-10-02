// TYPE: Functional
// ROLE: Única fuente del pool Postgres y del Drizzle relacional.
// RESPONSIBILITY: Crear el pool perezoso y exponer pool/orm/closePool.
// MAIN OPERATION: orm() Drizzle sobre el pool único; perezoso para no conectar en import.

import postgres, { type Sql } from 'postgres';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from '../schema.ts';
import { env } from './env.ts';

let sql: Sql | undefined;
let ormDb: PostgresJsDatabase<typeof schema> | undefined;

export type Db = PostgresJsDatabase<typeof schema>;

/**
 * Pool perezoso contra PG_URL (única fuente: config/env.ts; de ahí nunca
 * más sale la URL). Se crea al primer uso.
 */
export function pool(): Sql {
	if (!sql) {
		sql = postgres(env.PG_URL, { max: env.POOL_MAX });
	}
	return sql;
}

/** Drizzle relacional sobre el mismo pool (única vía de queries salvo salud SELECT 1). */
export function orm(): Db {
	if (!ormDb) ormDb = drizzle(pool(), { schema });
	return ormDb;
}

/** Cierra el pool (tests). Con timeout: un LISTEN permanente (eventos) no puede frenar el cierre. */
export async function closePool(): Promise<void> {
	if (sql) {
		const vivo = sql;
		sql = undefined;
		ormDb = undefined;
		// postgres.js espera conexiones reservadas (LISTEN); 2 s y se fuerza.
		await vivo.end({ timeout: 2 }).catch(() => undefined);
	}
}
