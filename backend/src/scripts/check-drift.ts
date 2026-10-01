// TYPE: Functional
// ROLE: Chequeo de drift entre schema.ts y las migraciones versionadas.
// RESPONSIBILITY: Migrar drizzle/ en una DB temporal y comparar sus tablas/columnas con schema.ts; falla con código 1 si difieren.
// MAIN OPERATION: checkDrift() crea posta_drift_tmp, aplica el migrador, difumina information_schema vs getTableConfig y borra la temporal.

import { log } from '../config/logger.ts';
import { env } from '../config/env.ts';
import * as schema from '../schema.ts';
import postgres from 'postgres';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { getTableConfig } from 'drizzle-orm/pg-core';
import { is } from 'drizzle-orm';
import { PgTable } from 'drizzle-orm/pg-core';

const TMP_DB = 'posta_drift_tmp';

// URL base (misma fuente que el pool: config/env.ts, por partes).
function urlBase(): string {
	const pass = env.PG_PASS ? `:${encodeURIComponent(env.PG_PASS)}` : '';
	return `postgres://${encodeURIComponent(env.PG_USER)}${pass}@${env.PG_HOST}:${env.PG_PORT}`;
}

// Normaliza tipos SQL para comparar lo declarado con information_schema.
function normalizar(tipo: string): string {
	return tipo.toLowerCase().replace(/\(\d+(,\d+)?\)/g, '').replace(/\s+/g, ' ').trim();
}

// Declarado en schema.ts: tabla → (columna → tipo).
function declarado(): Map<string, Map<string, string>> {
	const tablas = new Map<string, Map<string, string>>();
	for (const valor of Object.values(schema)) {
		if (!is(valor, PgTable)) continue;
		const cfg = getTableConfig(valor);
		const columnas = new Map<string, string>();
		for (const col of Object.values(cfg.columns)) {
			columnas.set(col.name, normalizar(col.getSQLType()));
		}
		tablas.set(cfg.name, columnas);
	}
	return tablas;
}

// Compara lo migrado con lo declarado; devuelve la lista de diferencias.
export async function checkDrift(): Promise<string[]> {
	const admin = postgres(`${urlBase()}/postgres`, { max: 1 });
	try {
		await admin.unsafe(`DROP DATABASE IF EXISTS ${TMP_DB}`);
		await admin.unsafe(`CREATE DATABASE ${TMP_DB} OWNER ${env.PG_USER}`);
	} finally {
		await admin.end();
	}
	const diferencias: string[] = [];
	const tmp = postgres(`${urlBase()}/${TMP_DB}`, { max: 1 });
	try {
		const db = drizzle(tmp);
		await migrate(db, { migrationsFolder: './drizzle' });
		const filas = await tmp<{ table: string; column: string; tipo: string }[]>`
			select table_name as table, column_name as column,
				case when data_type = 'USER-DEFINED' then udt_name else data_type end as tipo
			from information_schema.columns
			where table_schema = 'public'`;
		const migrado = new Map<string, Map<string, string>>();
		for (const f of filas) {
			let cols = migrado.get(f.table);
			if (!cols) {
				cols = new Map();
				migrado.set(f.table, cols);
			}
			cols.set(f.column, normalizar(f.tipo));
		}
		const decl = declarado();
		for (const [tabla, cols] of decl) {
			const mig = migrado.get(tabla);
			if (!mig) {
				diferencias.push(`tabla solo en schema.ts: ${tabla}`);
				continue;
			}
			for (const [col, tipo] of cols) {
				const tm = mig.get(col);
				if (tm === undefined) diferencias.push(`columna solo en schema.ts: ${tabla}.${col}`);
				else if (tm !== tipo) diferencias.push(`tipo distinto en ${tabla}.${col}: schema=${tipo} migracion=${tm}`);
			}
			for (const col of mig.keys()) {
				if (!cols.has(col)) diferencias.push(`columna solo en migraciones: ${tabla}.${col}`);
			}
		}
		for (const tabla of migrado.keys()) {
			if (tabla === '__drizzle_migrations') continue;
			if (!decl.has(tabla)) diferencias.push(`tabla solo en migraciones: ${tabla}`);
		}
	} finally {
		await tmp.end();
		const admin2 = postgres(`${urlBase()}/postgres`, { max: 1 });
		try {
			await admin2.unsafe(`DROP DATABASE IF EXISTS ${TMP_DB}`);
		} finally {
			await admin2.end();
		}
	}
	return diferencias;
}

if (import.meta.main) {
	try {
		const diferencias = await checkDrift();
		if (diferencias.length > 0) {
			log.error('drift: schema.ts difiere de drizzle/', { diferencias });
			process.exitCode = 1;
		} else {
			log.info('sin drift: schema.ts coincide con drizzle/');
		}
	} catch (err) {
		log.error('falló db:drift', { causa: err instanceof Error ? err.message : String(err) });
		process.exitCode = 1;
	}
}
