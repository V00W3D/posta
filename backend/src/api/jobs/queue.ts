// TYPE: Functional
// ROLE: Cola durable de trabajos (R1) sobre la tabla jobs.
// RESPONSIBILITY: Encolar, reclamar con SKIP LOCKED, cerrar o reintentar con backoff.
// MAIN OPERATION: enqueue/claimDue/finish/fail con advisory implícito por fila.

import { and, eq, lte, sql } from 'drizzle-orm';
import { orm, type Db } from '../../db.ts';
import { jobs } from '../../schema/system.ts';

/** Tipos de trabajo conocidos (la cola es genérica; el despacho vive en tasks). */
export type JobKind = 'etiquetar';

/** Fila reclamada lista para procesar. */
export type ClaimedJob = {
	id: string;
	kind: string;
	payload: unknown;
	attempts: number;
};

/** Tope de reintentos antes de declarar muerto un job. */
export const MAX_ATTEMPTS = 5;

/** Backoff en ms por intento (puro, testeable sin base). */
export const backoffMs = (attempts: number): number =>
	Math.min(30_000 * 2 ** Math.max(0, attempts), 10 * 60_000);

type T = Omit<Db, 'transaction'> | Db;

const db = (external?: T): T => (external ?? orm()) as T;

/** Símbolo exportado `enqueue`. Encola un trabajo para proceso async. Nunca tira por validación. */
export const enqueue = async (kind: JobKind, payload: Record<string, unknown>, external?: T): Promise<string> => {
	const rows = await db(external)
		.insert(jobs)
		.values({ kind, payload })
		.returning({ id: jobs.id });
	const id = rows[0]?.id;
	if (!id) throw new Error('no se pudo encolar el trabajo');
	return id;
};

/** Símbolo exportado `claimDue`. Reclama hasta `limit` vencidos (SKIP LOCKED, sin espera). */
export const claimDue = async (limit: number, external?: T): Promise<ClaimedJob[]> => {
	const d = db(external);
	const rows = await d.execute(sql`
		UPDATE jobs SET estado = 'tomado', tomado_en = now()
		WHERE id IN (
			SELECT id FROM jobs
			WHERE estado = 'pendiente' AND proximo_intento <= now()
			ORDER BY proximo_intento ASC LIMIT ${limit} FOR UPDATE SKIP LOCKED
		) RETURNING id, tipo, carga, intentos`);
	return (rows as unknown as Array<{ id: string; tipo: string; carga: unknown; intentos: number }>).map((r) => ({
		id: r.id,
		kind: r.tipo,
		payload: r.carga,
		attempts: r.intentos
	}));
};

/** Símbolo exportado `finish`. Borra el job procesado. */
export const finish = async (id: string, external?: T): Promise<void> => {
	await db(external).delete(jobs).where(eq(jobs.id, id));
};

/** Símbolo exportado `fail`. Reintenta con backoff o declara muerto al 5to fallo. */
export const fail = async (id: string, cause: string, external?: T): Promise<'reintento' | 'muerto'> => {
	const d = db(external);
	const rows = await d
		.update(jobs)
		.set({ attempts: sql`intentos + 1`, lastError: cause.slice(0, 500) })
		.where(eq(jobs.id, id))
		.returning({ attempts: jobs.attempts });
	const attempts = rows[0]?.attempts ?? MAX_ATTEMPTS;
	if (attempts >= MAX_ATTEMPTS) {
		await d.update(jobs).set({ status: 'muerto' }).where(eq(jobs.id, id));
		return 'muerto';
	}
	await d
		.update(jobs)
		.set({
			status: 'pendiente',
			notBefore: sql`now() + (${backoffMs(attempts)} || ' milliseconds')::interval`
		})
		.where(eq(jobs.id, id));
	return 'reintento';
};

/** Símbolo exportado `pendingCount`. Cuántos esperan (observabilidad del scheduler). */
export const pendingCount = async (external?: T): Promise<number> => {
	const rows = await db(external)
		.select({ n: sql<number>`count(*)::int` })
		.from(jobs)
		.where(and(eq(jobs.status, 'pendiente'), lte(jobs.notBefore, sql`now()`)));
	return rows[0]?.n ?? 0;
};
