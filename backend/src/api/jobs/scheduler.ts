// TYPE: Functional
// ROLE: Planificador simple dentro del proceso (INFRA-05).
// RESPONSIBILITY: Registrar tareas con intervalo y correrlas con lock único entre instancias.
// MAIN OPERATION: programar registra; iniciarJobs agenda con setInterval y pg_advisory_lock.

import { log } from '../../config/logger.ts';
import { pool } from '../../config/pgsql.ts';

/** Tarea registrada en el planificador con su intervalo en ms. */
export type TareaProg = {
	nombre: string;
	cadaMs: number;
	fn: () => Promise<unknown>;
};

const REGISTRO: TareaProg[] = [];
const INTERVALOS: Array<ReturnType<typeof setInterval>> = [];

/**
 * Registra una tarea en el único registro; valida intervalo positivo.
 * Tira antes de agendar (error de programación, no de corrida).
 */
export const programar = (t: TareaProg): void => {
	if (!t.nombre.trim()) throw new Error('la tarea necesita nombre');
	if (!Number.isFinite(t.cadaMs) || t.cadaMs <= 0) throw new Error('cadaMs debe ser positivo');
	if (REGISTRO.some((r) => r.nombre === t.nombre)) throw new Error(`tarea duplicada: ${t.nombre}`);
	REGISTRO.push(t);
};

// Una sola conexión dedicada para todos los locks de este proceso +
// mutex en proceso: las tareas corren de a una (el pool es chico y cada
// reserva + las queries de la tarea lo agotarían si corrieran en paralelo).
// El lock de sesión da la exclusión entre instancias; el mutex, dentro de esta.
type CxReservada = Awaited<ReturnType<ReturnType<typeof pool>['reserve']>>;

let CX_LOCKS: CxReservada | null = null;
let TURNO: Promise<void> = Promise.resolve();

const cxLocks = async (): Promise<CxReservada> => {
	if (!CX_LOCKS) CX_LOCKS = await pool().reserve();
	return CX_LOCKS;
};

/** Intenta tomar el advisory lock de la tarea; false = otra instancia la corre. */
export const tomarLock = async (nombre: string): Promise<boolean> => {
	const cx = await cxLocks();
	const tomada = (await cx.unsafe('SELECT pg_try_advisory_lock(hashtext($1)) AS ok', [nombre])) as Array<{
		ok: boolean;
	}>;
	return tomada[0]?.ok === true;
};

/** Libera el advisory lock de la tarea (siempre en finally). */
export const soltarLock = async (nombre: string): Promise<void> => {
	const cx = await cxLocks();
	await cx.unsafe('SELECT pg_advisory_unlock(hashtext($1))', [nombre]);
};

/**
 * Corre una tarea con lock dedicado; sin lock se salta; con error
 * se loguea y se sigue (una falla no detiene a las demás). El lock es de
 * sesión, así que se reserva una conexión dedicada para tomarlo y soltarlo
 * en el mismo lugar (del pool saldrían conexiones distintas).
 * Devuelve 'ok'|'saltada'|'fallo'.
 */
export const correrTarea = async (t: TareaProg): Promise<'ok' | 'saltada' | 'fallo'> => {
	// Mutex en proceso: las tareas corren de a una para no agotar el pool.
	const anterior = TURNO;
	let liberar!: () => void;
	TURNO = new Promise<void>((r) => (liberar = r));
	await anterior;
	try {
		return await correrConLock(t);
	} finally {
		liberar();
	}
};

const correrConLock = async (t: TareaProg): Promise<'ok' | 'saltada' | 'fallo'> => {
	const t0 = Date.now();
	if (!(await tomarLock(`infra02:${t.nombre}`))) return 'saltada';
	try {
		await t.fn();
		log.info('job', { tarea: t.nombre, estado: 'ok', ms: Date.now() - t0 });
		return 'ok';
	} catch (e) {
		log.error('job', { tarea: t.nombre, estado: 'fallo', causa: String((e as Error)?.message ?? e) });
		return 'fallo';
	} finally {
		await soltarLock(`infra02:${t.nombre}`);
	}
};

/**
 * Agenda todas las registradas con su intervalo y corre la primera
 * pasada sin bloquear el arranque. Sin tareas registradas no hace nada.
 */
export const iniciarJobs = (): void => {
	for (const t of REGISTRO) {
		void correrTarea(t);
		INTERVALOS.push(setInterval(() => void correrTarea(t), t.cadaMs));
	}
};

/** Solo tests: limpia el registro y frena intervalos. */
export const _resetJobs = (): void => {
	for (const i of INTERVALOS) clearInterval(i);
	INTERVALOS.length = 0;
	REGISTRO.length = 0;
};

export const _registroJobs = (): readonly TareaProg[] => {
	return REGISTRO;
};
