// TYPE: Functional
// ROLE: Planificador simple dentro del proceso (INFRA-02).
// RESPONSIBILITY: Registrar tareas con intervalo y correrlas con lock único entre instancias.
// MAIN OPERATION: programar registra; iniciarJobs agenda con setInterval y pg_advisory_lock.

import { log } from '../../config/logger.ts';
import { sql } from 'drizzle-orm';
import { pool } from '../../config/pgsql.ts';

export interface TareaProg {
	nombre: string;
	cadaMs: number;
	fn: () => Promise<unknown>;
}

const REGISTRO: TareaProg[] = [];
const INTERVALOS: Array<ReturnType<typeof setInterval>> = [];

// Propósito: registra una tarea en el único registro; valida intervalo positivo.
// Si falla, tira antes de agendar (error de programación, no de corrida).
export function programar(t: TareaProg): void {
	if (!t.nombre.trim()) throw new Error('la tarea necesita nombre');
	if (!Number.isFinite(t.cadaMs) || t.cadaMs <= 0) throw new Error('cadaMs debe ser positivo');
	if (REGISTRO.some((r) => r.nombre === t.nombre)) throw new Error(`tarea duplicada: ${t.nombre}`);
	REGISTRO.push(t);
}

// Propósito: intenta tomar el advisory lock de la tarea; false = otra instancia la corre.
export async function tomarLock(nombre: string): Promise<boolean> {
	const filas = (await pool().unsafe(
		'SELECT pg_try_advisory_lock(hashtext($1)) AS ok',
		[nombre]
	)) as Array<{ ok: boolean }>;
	return filas[0]?.ok === true;
}

// Propósito: libera el advisory lock de la tarea (siempre en finally).
export async function soltarLock(nombre: string): Promise<void> {
	await pool().unsafe('SELECT pg_advisory_unlock(hashtext($1))', [nombre]);
}

// Propósito: corre una tarea con lock; sin lock se salta; con error se loguea
// y se sigue (una falla no detiene a las demás). Devuelve 'ok'|'saltada'|'fallo'.
export async function correrTarea(t: TareaProg): Promise<'ok' | 'saltada' | 'fallo'> {
	const t0 = Date.now();
	if (!(await tomarLock(`infra02:${t.nombre}`))) return 'saltada';
	try {
		await t.fn();
		log.info(JSON.stringify({ evento: 'job', tarea: t.nombre, estado: 'ok', ms: Date.now() - t0 }));
		return 'ok';
	} catch (e) {
		log.error(JSON.stringify({ evento: 'job', tarea: t.nombre, estado: 'fallo', causa: String((e as Error)?.message ?? e) }));
		return 'fallo';
	} finally {
		await soltarLock(`infra02:${t.nombre}`);
	}
}

// Propósito: agenda todas las registradas con su intervalo y corre la primera
// pasada sin bloquear el arranque. Sin tareas registradas no hace nada.
export function iniciarJobs(): void {
	for (const t of REGISTRO) {
		void correrTarea(t);
		INTERVALOS.push(setInterval(() => void correrTarea(t), t.cadaMs));
	}
}

// Solo tests: limpia el registro y frena intervalos.
export function _resetJobs(): void {
	for (const i of INTERVALOS) clearInterval(i);
	INTERVALOS.length = 0;
	REGISTRO.length = 0;
}

export function _registroJobs(): readonly TareaProg[] {
	return REGISTRO;
}
