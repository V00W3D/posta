// TYPE: Functional
// ROLE: Tareas de limpieza y purga del backend (INFRA-05).
// RESPONSIBILITY: Seis purgas puras e independientes sobre la base.
// MAIN OPERATION: limpiarTokens/purgarCuentas/purgarPostasVencidas/limpiarMedios/limpiarNotificaciones/limpiarAuditoria devuelven filas afectadas.

import { and, eq, lt, sql } from 'drizzle-orm';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { orm, type Db } from '../../config/pgsql.ts';
import { medios, notificaciones, parcelas, postas, tokens, users } from '../../schema.ts';
import { limpiar as limpiarTokensBase } from '../../modules/auth/services/tokens.ts';
import { limpiarAuditoria as limpiarAuditoriaBase } from '../../modules/admin/services/auditoria.ts';
import { DIR_MEDIOS } from '../../modules/medios/service.ts';
import { log } from '../../config/logger.ts';

type T = Omit<Db, 'transaction'> | Db;

const db = (externa?: T): T => {
	return (externa ?? orm()) as T;
};

/**
 * Borra tokens vencidos/usados/revocados; delega en tokens.limpiar.
 * Si falla, tira y el planificador lo aísla sin frenar las demás.
 */
export const limpiarTokens = async (externa?: T): Promise<number> => {
	if (externa) {
		const filas = await (externa as Db).execute(
			sql`DELETE FROM tokens WHERE expires_at < now() OR used_at IS NOT NULL OR revoked_at IS NOT NULL`
		);
		return (filas as unknown as { rowCount?: number }).rowCount ?? 0;
	}
	return limpiarTokensBase();
};

/**
 * Purga cuentas con baja voluntaria de más de 30 días: borra el
 * usuario (cascada) y borra su fila de parcela para que la celda quede
 * disponible en la espiral. La baja de admin no se toca.
 * DECISIÓN MAPA-02 (auditada): no existe columna reservada_hasta; el plazo se
 * mide con users.deleted_at + 30d (fuente de verdad). parcelas.liberada_at
 * solo marca cuándo se reservó/liberó, no define el vencimiento. No migrar.
 */
export const purgarCuentas = async (externa?: T): Promise<number> => {
	const d = db(externa);
	const vencidas = await d
		.select({ id: users.id })
		.from(users)
		.where(
			and(
				eq(users.deleted, true),
				eq(users.bajaMotivo, 'voluntaria'),
				lt(users.deletedAt, sql`now() - interval '30 days'`)
			)
		);
	let n = 0;
	for (const v of vencidas) {
		await d.delete(users).where(eq(users.id, v.id));
		// Borrar la fila (no marcar 'libre'): asignarParcela considera libre
		// solo la celda sin fila; una fila 'libre' seguiría ocupando su (x,y).
		await d
			.delete(parcelas)
			.where(and(eq(parcelas.ocupanteId, v.id), eq(parcelas.ocupanteTipo, 'usuario')));
		n += 1;
	}
	return n;
};

/**
 * Marca deleted las postas vencidas hace más de 90 días (POST-09; purga
 * lógica, las filas se conservan para auditoría y las consultas ya las ocultan
 * desde el vencimiento vía vigente()). Una vencida reciente (<90d) no se toca.
 */
export const purgarPostasVencidas = async (externa?: T): Promise<number> => {
	const d = db(externa);
	const filas = await d
		.update(postas)
		.set({ deleted: true, deletedAt: sql`now()` })
		.where(
			and(
				eq(postas.deleted, false),
				lt(postas.expiresAt, sql`now() - interval '90 days'`),
				// expires_at null (fija) nunca vence; el lt con null ya es falso, esto es cinturón.
				sql`${postas.expiresAt} IS NOT NULL`
			)
		)
		.returning({ id: postas.id });
	return filas.length;
};

/**
 * Borra medios huérfanos (sin uso 24h): fila + archivos en disco.
 * Falla por ítem (CU-MED-04-01 alternativo): se registra y se continúa con el resto.
 */
export const limpiarMedios = async (externa?: T): Promise<number> => {
	const d = db(externa);
	const huerfanos = await d
		.select({ id: medios.id })
		.from(medios)
		.where(and(eq(medios.usadoPor, ''), lt(medios.createdAt, sql`now() - interval '24 hours'`)));
	let n = 0;
	for (const h of huerfanos) {
		try {
			await d.delete(medios).where(eq(medios.id, h.id));
		} catch (e) {
			log.error('job', { tarea: 'limpiarMedios', estado: 'item-fallo', id: h.id, causa: String((e as Error)?.message ?? e) });
			continue;
		}
		for (const suf of ['.webp', '.mini.webp']) {
			try {
				await unlink(path.join(DIR_MEDIOS, `${h.id}${suf}`));
			} catch {
				// El archivo puede no existir (carrera o disco limpio): se sigue.
			}
		}
		n += 1;
	}
	return n;
};

/** Borra notificaciones con más de 90 días (SOC-06). */
export const limpiarNotificaciones = async (externa?: T): Promise<number> => {
	const d = db(externa);
	const filas = await d
		.delete(notificaciones)
		.where(lt(notificaciones.createdAt, sql`now() - interval '90 days'`))
		.returning({ id: notificaciones.id });
	return filas.length;
};

/**
 * Purga auditoría con más de 1 año (MOD-03: retención mínima).
 * Delega en el helper de auditoría; si falla, tira y el planificador lo aísla.
 */
export const limpiarAuditoria = async (externa?: T): Promise<number> => {
	return limpiarAuditoriaBase(externa);
};

export const TAREAS_INFRA05 = [
	{ nombre: 'limpiarTokens', cadaMs: 60 * 60 * 1000, fn: limpiarTokens },
	{ nombre: 'purgarCuentas', cadaMs: 24 * 60 * 60 * 1000, fn: purgarCuentas },
	{ nombre: 'purgarPostasVencidas', cadaMs: 24 * 60 * 60 * 1000, fn: purgarPostasVencidas },
	{ nombre: 'limpiarMedios', cadaMs: 24 * 60 * 60 * 1000, fn: limpiarMedios },
	{ nombre: 'limpiarNotificaciones', cadaMs: 24 * 60 * 60 * 1000, fn: limpiarNotificaciones },
	{ nombre: 'limpiarAuditoria', cadaMs: 24 * 60 * 60 * 1000, fn: limpiarAuditoria }
] as const;

/** Alias histórico (INFRA-02): no usar en código nuevo. */
export const TAREAS_INFRA02 = TAREAS_INFRA05;
