// TYPE: Functional
// ROLE: Planificador simple dentro del proceso (INFRA-05).
// RESPONSIBILITY: Registrar tareas con intervalo y correrlas con lock único entre instancias.
// MAIN OPERATION: programar registra; iniciarJobs agenda con setInterval y pg_advisory_lock.

import { log } from '../../api/telemetry.ts';
import { pool } from '../../db.ts';

/** Tarea registrada en el planificador con su intervalo en ms. */
export type ScheduledTask = {
	nombre: string;
	everyMs: number;
	fn: () => Promise<unknown>;
};

const REGISTRY: ScheduledTask[] = [];
const INTERVALS: Array<ReturnType<typeof setInterval>> = [];

/**
 * Registra una tarea en el único registro; valida intervalo positivo.
 * Tira antes de agendar (error de programación, no de corrida).
 */
export const schedule = (t: ScheduledTask): void => {
	if (!t.nombre.trim()) throw new Error('la tarea necesita nombre');
	if (!Number.isFinite(t.everyMs) || t.everyMs <= 0) throw new Error('everyMs debe ser positivo');
	if (REGISTRY.some((r) => r.nombre === t.nombre)) throw new Error(`tarea duplicada: ${t.nombre}`);
	REGISTRY.push(t);
};

// Una sola conexión dedicada para todos los locks de este proceso +
// mutex en proceso: las tareas corren de a una (el pool es chico y cada
// reserva + las queries de la tarea lo agotarían si corrieran en paralelo).
// El lock de sesión da la exclusión entre instancias; el mutex, dentro de esta.
type ReservedConn = Awaited<ReturnType<ReturnType<typeof pool>['reserve']>>;

let LOCK_CONN: ReservedConn | null = null;
let TURN: Promise<void> = Promise.resolve();

const lockConn = async (): Promise<ReservedConn> => {
	// Una conexión reservada muerta (corte de red, reinicio de PG) dejaba al
	// planificador clavado para siempre; se valida y se re-reserva si falló.
	if (LOCK_CONN) {
		try {
			await LOCK_CONN.unsafe('SELECT 1');
			return LOCK_CONN;
		} catch {
			try {
				await LOCK_CONN.release();
			} catch {
				// Ya estaba muerta; se sigue a re-reservar.
			}
			LOCK_CONN = null;
		}
	}
	LOCK_CONN = await pool().reserve();
	return LOCK_CONN;
};

/** Intenta tomar el advisory lock de la tarea; false = otra instancia la corre. */
export const acquireLock = async (name: string): Promise<boolean> => {
	const cx = await lockConn();
	const taken = (await cx.unsafe('SELECT pg_try_advisory_lock(hashtext($1)) AS ok', [name])) as Array<{
		ok: boolean;
	}>;
	return taken[0]?.ok === true;
};

/** Libera el advisory lock de la tarea (siempre en finally). */
export const releaseLock = async (name: string): Promise<void> => {
	const cx = await lockConn();
	await cx.unsafe('SELECT pg_advisory_unlock(hashtext($1))', [name]);
};

/**
 * Corre una tarea con lock dedicado; sin lock se salta; con error
 * se loguea y se sigue (una falla no detiene a las demás). El lock es de
 * sesión, así que se reserva una conexión dedicada para tomarlo y soltarlo
 * en el mismo lugar (del pool saldrían conexiones distintas).
 * Devuelve 'ok'|'saltada'|'fallo'.
 */
/** Símbolo exportado `runTask`. */
export const runTask = async (t: ScheduledTask): Promise<'ok' | 'saltada' | 'fallo'> => {
	// Mutex en proceso: las tareas corren de a una para no agotar el pool.
	const previous = TURN;
	let release!: () => void;
	TURN = new Promise<void>((r) => (release = r));
	await previous;
	try {
		return await runWithLock(t);
	} finally {
		release();
	}
};

const runWithLock = async (t: ScheduledTask): Promise<'ok' | 'saltada' | 'fallo'> => {
	const t0 = Date.now();
	if (!(await acquireLock(`infra02:${t.nombre}`))) return 'saltada';
	try {
		await t.fn();
		log.info('job', { tarea: t.nombre, estado: 'ok', ms: Date.now() - t0 });
		return 'ok';
	} catch (e) {
		log.error('job', { tarea: t.nombre, estado: 'fallo', causa: String((e as Error)?.message ?? e) });
		return 'fallo';
	} finally {
		await releaseLock(`infra02:${t.nombre}`);
	}
};

/**
 * Agenda todas las registradas con su intervalo y corre la primera
 * pasada sin bloquear el arranque. Sin tareas registradas no hace nada.
 */
export const startJobs = (): void => {
	for (const t of REGISTRY) {
		void runTask(t);
		INTERVALS.push(setInterval(() => void runTask(t), t.everyMs));
	}
};

/** Solo tests: limpia el registro y frena intervalos. */
export const _resetJobs = (): void => {
	for (const i of INTERVALS) clearInterval(i);
	INTERVALS.length = 0;
	REGISTRY.length = 0;
};

/** Solo tests: expone el registro de tareas planificadas (solo lectura). */
export const _jobRegistry = (): readonly ScheduledTask[] => {
	return REGISTRY;
};
