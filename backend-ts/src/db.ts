// TYPE: Functional
// ROLE: Puerta única al pool Postgres del backend-ts (misma DB que el Rust).
// RESPONSIBILITY: Exponer pool perezoso, query helpers y tx (el log vive en logs.ts).
// MAIN OPERATION: orm() Drizzle relacional sobre el pool único + query("SELECT 1") solo para salud.
// Usos crudos restantes: query("SELECT 1") en salud (sonda) y los helpers query/queryOne/queryOpt/execute/tx
// conservados como compat para flujos con SQL no expresable en Drizzle (documentados por uso); el resto migra a orm().
// Vive arriba (src/) y no en un módulo porque todos los módulos lo usan: es la única excepción al "nada compartido" (múltiples pools serían un bug).

import postgres, { type Sql } from 'postgres';
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { HTTPException } from 'hono/http-exception';
import { logError, logInfo, logWarn } from './logs.ts';
import * as schema from './schema.ts';

let sql: Sql | undefined;
let ormDb: PostgresJsDatabase<typeof schema> | undefined;

/** Pool perezoso contra la misma DB (DATABASE_URL). Se crea al primer uso. */
export function db(): Sql {
	if (!sql) {
		const url = process.env.DATABASE_URL;
		if (!url) throw new Error('DATABASE_URL debe estar definida en el entorno');
		const max = Number(process.env.POOL_MAX ?? 5);
		sql = postgres(url, { max: Number.isFinite(max) ? max : 5 });
	}
	return sql;
}

/** Cierra el pool (tests). */
export async function closeDb(): Promise<void> {
	if (sql) {
		await sql.end();
		sql = undefined;
		ormDb = undefined;
	}
}

/** Drizzle relacional sobre el mismo pool (única vía de queries salvo salud SELECT 1). */
export function orm(): PostgresJsDatabase<typeof schema> {
	if (!ormDb) ormDb = drizzle(db(), { schema });
	return ormDb;
}

/** Compat: misma firma de siempre, pero emite vía logs.ts (único emisor JSON). Sin PII. */
export function log(
	level: 'info' | 'warn' | 'error',
	msg: string,
	fields: Record<string, unknown> = {}
): void {
	const { requestId, ...rest } = fields;
	const rid = typeof requestId === 'string' ? requestId : undefined;
	if (level === 'error') logError(rid, msg, rest);
	else if (level === 'warn') logWarn(rid, msg, rest);
	else logInfo(rid, msg, rest);
}

/** Mapea errores de postgres (porsager) una sola vez: unique → 409, check/FK → 400.
 * Desenvuelve Drizzle (el code real vive en cause) hasta 3 niveles. */
export function fromDbError(e: unknown): HTTPException {
	let cur: unknown = e;
	for (let i = 0; i < 3 && cur; i++) {
		const err = cur as { code?: string; constraint_name?: string; message?: string };
		const code = err?.code ?? '';
		if (code === '23505') {
			const c = err.constraint_name ?? '';
			if (c.includes('username')) return new HTTPException(409, { message: 'El username ya existe' });
			if (c.includes('email')) return new HTTPException(409, { message: 'El email ya existe' });
			return new HTTPException(409, { message: 'El recurso ya existe' });
		}
		if (code === '23503' || code === '23502' || code === '23514') {
			return new HTTPException(400, {
				message: `Datos inválidos: dato inválido (${err.constraint_name ?? code})`
			});
		}
		cur = (cur as { cause?: unknown })?.cause;
	}
	return new HTTPException(500, { message: 'Error interno del servidor' });
}

export async function query<T = Record<string, unknown>>(
	q: string,
	params: unknown[] = []
): Promise<T[]> {
	try {
		return (await db().unsafe(q, params as never[])) as T[];
	} catch (e) {
		throw fromDbError(e);
	}
}

export async function queryOne<T = Record<string, unknown>>(
	q: string,
	params: unknown[] = []
): Promise<T> {
	const rows = await query<T>(q, params);
	const first = rows[0];
	if (!first) {
		throw new HTTPException(404, { message: 'No encontrado' });
	}
	return first;
}

export async function queryOpt<T = Record<string, unknown>>(
	q: string,
	params: unknown[] = []
): Promise<T | null> {
	const rows = await query<T>(q, params);
	return rows[0] ?? null;
}

export async function execute(q: string, params: unknown[] = []): Promise<number> {
	try {
		const res = await db().unsafe(q, params as never[]);
		return res.count ?? 0;
	} catch (e) {
		throw fromDbError(e);
	}
}

/** Cliente transaccional: los helpers atan a la misma conexión (BEGIN/COMMIT reales). */
export interface TxClient {
	query<T = Record<string, unknown>>(q: string, params?: unknown[]): Promise<T[]>;
	queryOne<T = Record<string, unknown>>(q: string, params?: unknown[]): Promise<T>;
	queryOpt<T = Record<string, unknown>>(q: string, params?: unknown[]): Promise<T | null>;
	execute(q: string, params?: unknown[]): Promise<number>;
}

/** Corre el callback en una transacción (todo o nada, una sola conexión). */
export async function tx<T>(fn: (t: TxClient) => Promise<T>): Promise<T> {
	try {
		const out = (await db().begin(async (tb): Promise<unknown> => {
			const run = async <R>(q: string, params: unknown[]): Promise<R[]> => {
				try {
					const rows = (await tb.unsafe(q, params as never[])) as unknown as R[];
					return rows;
				} catch (e) {
					throw fromDbError(e);
				}
			};
			const t: TxClient = {
				query: (q, p = []) => run(q, p),
				queryOne: async (q, p = []) => {
					const rows = await run<Record<string, unknown>>(q, p);
					if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
					return rows[0] as never;
				},
				queryOpt: async (q, p = []) => ((await run(q, p))[0] as never) ?? null,
				execute: async (q, p = []) => {
					try {
						const res = (await tb.unsafe(q, p as never[])) as unknown as { count?: number };
						return res.count ?? 0;
					} catch (e) {
						throw fromDbError(e);
					}
				}
			};
			return fn(t);
		})) as T;
		return out;
	} catch (e) {
		if (e instanceof HTTPException) throw e;
		throw fromDbError(e);
	}
}
