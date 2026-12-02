// TYPE: Functional
// ROLE: Chequeo de drift entre schema/ y las migraciones versionadas.
// RESPONSIBILITY: Migrar drizzle/ en una DB temporal y comparar sus tablas/columnas con schema/; falla con código 1 si difieren.
// MAIN OPERATION: checkDrift() crea posta_drift_tmp, aplica el migrador, difumina information_schema vs getTableConfig y borra la temporal.

import { log } from '../api/telemetry.ts';
import { env } from '../env.ts';
import * as authSchema from '../schema/auth.ts';
import * as postsSchema from '../schema/posts.ts';
import * as groupsSchema from '../schema/groups.ts';
import * as socialSchema from '../schema/social.ts';
import * as moderationSchema from '../schema/moderation.ts';
import * as systemSchema from '../schema/system.ts';

/** Tablas de todos los dominios juntas (el drift compara el conjunto). */
const schema = { ...authSchema, ...postsSchema, ...groupsSchema, ...socialSchema, ...moderationSchema, ...systemSchema };
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { is } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';

const TMP_DB = 'posta_drift_tmp';

// URL base (misma fuente que el pool: env.ts, por partes).
const baseUrl = (): string => {
	const pass = env.PG_PASS ? `:${encodeURIComponent(env.PG_PASS)}` : '';
	return `postgres://${encodeURIComponent(env.PG_USER)}${pass}@${env.PG_HOST}:${env.PG_PORT}`;
}

// Normaliza tipos SQL para comparar lo declarado con information_schema.
// information_schema dice ARRAY para text[]: se equipara (solo hay arrays de texto).
const normalize = (tipo: string): string => {
	const t = tipo.toLowerCase().replace(/\(\d+(,\d+)?\)/g, '').replace(/\s+/g, ' ').trim();
	return t === 'array' ? 'text[]' : t;
}

// Declarado en schema.ts: tabla → (columna → tipo).
const declared = (): Map<string, Map<string, string>> => {
	const tables = new Map<string, Map<string, string>>();
	for (const valor of Object.values(schema)) {
		if (!is(valor, PgTable)) continue;
		const cfg = getTableConfig(valor);
		const columns = new Map<string, string>();
		for (const col of Object.values(cfg.columns)) {
			columns.set(col.name, normalize(col.getSQLType()));
		}
		tables.set(cfg.name, columns);
	}
	return tables;
}

// Compara lo migrado con lo declarado; devuelve la lista de diferencias.
/**
 * Compara drizzle/ migrado contra schema/ declarado.
 * @returns Lista de diferencias (vacía si coinciden).
 */
export const checkDrift = async (): Promise<string[]> => {
	const admin = postgres(`${baseUrl()}/postgres`, { max: 1 });
	try {
		await admin.unsafe(`DROP DATABASE IF EXISTS ${TMP_DB}`);
		await admin.unsafe(`CREATE DATABASE ${TMP_DB} OWNER ${env.PG_USER}`);
	} finally {
		await admin.end();
	}
	const differences: string[] = [];
	const tmp = postgres(`${baseUrl()}/${TMP_DB}`, { max: 1 });
	try {
		const db = drizzle(tmp);
		await migrate(db, { migrationsFolder: './drizzle' });
		const rows = await tmp<{ table: string; column: string; tipo: string }[]>`
			select table_name as table, column_name as column,
				case when data_type = 'USER-DEFINED' then udt_name else data_type end as tipo
			from information_schema.columns
			where table_schema = 'public'`;
		const migrated = new Map<string, Map<string, string>>();
		for (const f of rows) {
			let cols = migrated.get(f.table);
			if (!cols) {
				cols = new Map();
				migrated.set(f.table, cols);
			}
			cols.set(f.column, normalize(f.tipo));
		}
		const decl = declared();
		for (const [table, cols] of decl) {
			const mig = migrated.get(table);
			if (!mig) {
				differences.push(`tabla solo en schema.ts: ${table}`);
				continue;
			}
			for (const [col, tipo] of cols) {
				const tm = mig.get(col);
				if (tm === undefined) differences.push(`columna solo en schema.ts: ${table}.${col}`);
				else if (tm !== tipo) differences.push(`tipo distinto en ${table}.${col}: schema=${ tipo} migracion=${tm}`);
			}
			for (const col of mig.keys()) {
				if (!cols.has(col)) differences.push(`columna solo en migraciones: ${table}.${col}`);
			}
		}
		for (const table of migrated.keys()) {
			if (table === '__drizzle_migrations') continue;
			if (!decl.has(table)) differences.push(`tabla solo en migraciones: ${table}`);
		}
	} finally {
		await tmp.end();
		const admin2 = postgres(`${baseUrl()}/postgres`, { max: 1 });
		try {
			await admin2.unsafe(`DROP DATABASE IF EXISTS ${TMP_DB}`);
		} finally {
			await admin2.end();
		}
	}
	return differences;
}

if (import.meta.main) {
	try {
		const differences = await checkDrift();
		if (differences.length > 0) {
			log.error('drift: schema/ difiere de drizzle/', { differences });
			process.exitCode = 1;
		} else {
			log.info('sin drift: schema/ coincide con drizzle/');
		}
	} catch (err) {
		log.error('falló db:drift', { causa: err instanceof Error ? err.message : String(err) });
		process.exitCode = 1;
	}
}
