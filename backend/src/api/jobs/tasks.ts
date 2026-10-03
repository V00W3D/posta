// TYPE: Functional
// ROLE: Tareas de limpieza y purga del backend (INFRA-05).
// RESPONSIBILITY: Seis purgas puras e independientes sobre la base.
// MAIN OPERATION: limpiarTokens/purgarCuentas/purgarPostasVencidas/limpiarMedios/limpiarNotificaciones/limpiarAuditoria devuelven filas afectadas.

import { and, eq, lt, sql } from 'drizzle-orm';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { orm, type Db } from '../../db.ts';
import { media, notifications, plots, posts, tokens, users } from '../../schema.ts';
import { cleanTokens as cleanTokensBase } from '../modules/auth/common.ts';
import { cleanAudit as cleanAuditBase } from '../modules/admin/common.ts';
import { MEDIA_DIR } from '../modules/media/common.ts';
import { log } from '../../api/telemetry.ts';

type T = Omit<Db, 'transaction'> | Db;

const db = (external?: T): T => {
	return (external ?? orm()) as T;
};

/**
 * Borra tokens vencidos/usados/revocados; delega en tokens.clear.
 * Si falla, tira y el planificador lo aísla sin frenar las demás.
 */
export const cleanTokens = async (external?: T): Promise<number> => {
	if (external) {
		const rows = await (external as Db).execute(
			sql`DELETE FROM tokens WHERE expires_at < now() OR used_at IS NOT NULL OR revoked_at IS NOT NULL`
		);
		return (rows as unknown as { rowCount?: number }).rowCount ?? 0;
	}
	return cleanTokensBase();
};

/**
 * Purga cuentas con baja voluntaria de más de 30 días: borra el
 * usuario (cascada) y borra su fila de parcela para que la celda quede
 * disponible en la espiral. La baja de admin no se toca.
 * DECISIÓN MAPA-02 (auditada): no existe columna reservada_hasta; el plazo se
 * mide con users.deleted_at + 30d (fuente de verdad). plots.liberada_at
 * solo marca cuándo se reservó/liberó, no define el vencimiento. No migrar.
 */
/** Símbolo exportado `purgeAccounts`. */
export const purgeAccounts = async (external?: T): Promise<number> => {
	const d = db(external);
	const expired = await d
		.select({ id: users.id })
		.from(users)
		.where(
			and(
				eq(users.deleted, true),
				eq(users.deactivationReason, 'voluntaria'),
				lt(users.deletedAt, sql`now() - interval '30 days'`)
			)
		);
	let n = 0;
	for (const v of expired) {
		await d.delete(users).where(eq(users.id, v.id));
		// Borrar la fila (no marcar 'libre'): asignarParcela considera libre
		// solo la celda sin fila; una fila 'libre' seguiría ocupando su (x,y).
		await d
			.delete(plots)
			.where(and(eq(plots.occupantId, v.id), eq(plots.occupantType, 'usuario')));
		n += 1;
	}
	return n;
};

/**
 * Marca deleted las posts expired hace más de 90 días (POST-09; purga
 * lógica, las rows se conservan para auditoría y las consultas ya las ocultan
 * desde el vencimiento vía vigente()). Una vencida reciente (<90d) no se toca.
 */
/** Símbolo exportado `purgeExpiredPosts`. */
export const purgeExpiredPosts = async (external?: T): Promise<number> => {
	const d = db(external);
	const rows = await d
		.update(posts)
		.set({ deleted: true, deletedAt: sql`now()` })
		.where(
			and(
				eq(posts.deleted, false),
				lt(posts.expiresAt, sql`now() - interval '90 days'`),
				// expires_at null (fija) nunca vence; el lt con null ya es falso, esto es cinturón.
				sql`${posts.expiresAt} IS NOT NULL`
			)
		)
		.returning({ id: posts.id });
	return rows.length;
};

/**
 * Borra media huérfanos (sin uso 24h): fila + archivos en disco.
 * Falla por ítem (CU-MED-04-01 alternativo): se registra y se continúa con el resto.
 */
export const cleanMedia = async (external?: T): Promise<number> => {
	const d = db(external);
	const orphans = await d
		.select({ id: media.id })
		.from(media)
		.where(and(eq(media.usedBy, ''), lt(media.createdAt, sql`now() - interval '24 hours'`)));
	let n = 0;
	for (const h of orphans) {
		try {
			await d.delete(media).where(eq(media.id, h.id));
		} catch (e) {
			log.error('job', { tarea: 'limpiarMedios', estado: 'item-fallo', id: h.id, causa: String((e as Error)?.message ?? e) });
			continue;
		}
		for (const suf of ['.webp', '.mini.webp']) {
			try {
				await unlink(path.join(MEDIA_DIR, `${h.id}${suf}`));
			} catch {
				// El archivo puede no existir (carrera o disco limpio): se sigue.
			}
		}
		n += 1;
	}
	return n;
};

/** Borra notifications con más de 90 días (SOC-06). */
export const cleanNotifications = async (external?: T): Promise<number> => {
	const d = db(external);
	const rows = await d
		.delete(notifications)
		.where(lt(notifications.createdAt, sql`now() - interval '90 days'`))
		.returning({ id: notifications.id });
	return rows.length;
};

/**
 * Purga auditoría con más de 1 año (MOD-03: retención mínima).
 * Delega en el helper de auditoría; si falla, tira y el planificador lo aísla.
 */
export const cleanAudit = async (external?: T): Promise<number> => {
	return cleanAuditBase(external);
};

/** Tareas periódicas de infraestructura (limpieza y purga) con su intervalo. */
export const TASKS_INFRA05 = [
	{ nombre: 'limpiarTokens', everyMs: 60 * 60 * 1000, fn: cleanTokens },
	{ nombre: 'purgarCuentas', everyMs: 24 * 60 * 60 * 1000, fn: purgeAccounts },
	{ nombre: 'purgarPostasVencidas', everyMs: 24 * 60 * 60 * 1000, fn: purgeExpiredPosts },
	{ nombre: 'limpiarMedios', everyMs: 24 * 60 * 60 * 1000, fn: cleanMedia },
	{ nombre: 'limpiarNotificaciones', everyMs: 24 * 60 * 60 * 1000, fn: cleanNotifications },
	{ nombre: 'limpiarAuditoria', everyMs: 24 * 60 * 60 * 1000, fn: cleanAudit }
] as const;

/** Alias histórico (INFRA-02): no usar en código nuevo. */
export const TASKS_INFRA02 = TASKS_INFRA05;
