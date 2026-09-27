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

/** Cliente transaccional: los helpers atan a la misma conexión (BEGIN/COMMIT reales). */
export interface TxClient {
  query<T = Record<string, unknown>>(q: string, params?: unknown[]): Promise<T[]>;
  queryOne<T = Record<string, unknown>>(q: string, params?: unknown[]): Promise<T>;
  queryOpt<T = Record<string, unknown>>(q: string, params?: unknown[]): Promise<T | null>;
  execute(q: string, params?: unknown[]): Promise<number>;
}

/** Corre el callback en una transacción (todo o nada, una sola conexión). */
export async function tx<T>(fn: (t: TxClient) => Promise<T>): Promise<T> {
  const { AppError } = await import("./error.ts");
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
          if (!rows[0]) throw AppError.notFound();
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
        },
      };
      return fn(t);
    })) as T;
    return out;
  } catch (e) {
    if (e instanceof AppError) throw e;
    throw fromDbError(e);
  }
}
