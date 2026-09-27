// TYPE: Functional
// ROLE: Única fuente del pool Postgres y del Drizzle relacional.
// RESPONSIBILITY: Crear el pool perezoso y exponer pool/orm/closePool.
// MAIN OPERATION: orm() Drizzle sobre el pool único; perezoso para no reventar sin DATABASE_URL.

import postgres, { type Sql } from 'postgres';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as schema from '../schema.ts';

let sql: Sql | undefined;
let ormDb: PostgresJsDatabase<typeof schema> | undefined;

export type Db = PostgresJsDatabase<typeof schema>;

/** Pool perezoso contra la misma DB (DATABASE_URL). Se crea al primer uso. */
export function pool(): Sql {
	if (!sql) {
		const url = process.env.DATABASE_URL;
		if (!url) throw new Error('DATABASE_URL debe estar definida en el entorno');
		const max = Number(process.env.POOL_MAX ?? 5);
		sql = postgres(url, { max: Number.isFinite(max) ? max : 5 });
	}
	return sql;
}

/** Drizzle relacional sobre el mismo pool (única vía de queries salvo salud SELECT 1). */
export function orm(): Db {
	if (!ormDb) ormDb = drizzle(pool(), { schema });
	return ormDb;
}

/** Cierra el pool (tests). */
export async function closePool(): Promise<void> {
	if (sql) {
		await sql.end();
		sql = undefined;
		ormDb = undefined;
	}
}
