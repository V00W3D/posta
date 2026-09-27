import { sql } from 'drizzle-orm';
import { db } from './db.js';

// Readiness real: SELECT 1 a la misma DB del Rust. Si responde, el TS ya
// habla Postgres (el schema del dominio llega con la migración de endpoints).
export async function lista(): Promise<{ ok: boolean }> {
	try {
		await db.execute(sql`SELECT 1`);
		return { ok: true };
	} catch {
		return { ok: false };
	}
}
