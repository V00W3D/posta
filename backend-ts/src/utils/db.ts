// TYPE: Functional
// ROLE: Infra compartida del backend-ts: pool Postgres, log JSON y helpers.
// RESPONSIBILITY: Exponer pool perezoso, query helpers y log estructurado.
// MAIN OPERATION: query/queryOne/queryOpt/execute contra la misma DB del Rust.

import postgres, { type Sql } from "postgres";
import { fromDbError } from "./error.ts";

let sql: Sql | undefined;

/** Pool perezoso contra la misma DB (DATABASE_URL). Se crea al primer uso. */
export function db(): Sql {
  if (!sql) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL debe estar definida en el entorno");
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
  }
}

/** Log JSON estructurado a stdout: nivel, mensaje y campos. Sin PII. */
export function log(level: "info" | "warn" | "error", msg: string, fields: Record<string, unknown> = {}): void {
  const line = JSON.stringify({ level, msg, ...fields, ts: new Date().toISOString() });
  if (level === "error") console.error(line);
  else console.log(line);
}

export async function query<T = Record<string, unknown>>(q: string, params: unknown[] = []): Promise<T[]> {
  try {
    return (await db().unsafe(q, params as never[])) as T[];
  } catch (e) {
    throw fromDbError(e);
  }
}

export async function queryOne<T = Record<string, unknown>>(q: string, params: unknown[] = []): Promise<T> {
  const rows = await query<T>(q, params);
  const first = rows[0];
  if (!first) {
    const { AppError } = await import("./error.ts");
    throw AppError.notFound();
  }
  return first;
}

export async function queryOpt<T = Record<string, unknown>>(
  q: string,
  params: unknown[] = [],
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
