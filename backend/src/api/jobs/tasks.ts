// TYPE: Functional
// ROLE: Tareas de limpieza y purga del backend (INFRA-05).
// RESPONSIBILITY: Seis purgas puras e independientes sobre la base.
// MAIN OPERATION: limpiarTokens/purgarCuentas/purgarPostasVencidas/limpiarMedios/limpiarNotificaciones/limpiarAuditoria devuelven filas afectadas.

import { and, eq, lt, sql } from 'drizzle-orm';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import { orm, type Db } from '../../db.ts';
import { media, postItems, posts } from '../../schema/posts.ts';
import { conversations, notifications } from '../../schema/social.ts';
import { tokens, users } from '../../schema/auth.ts';
import { cleanTokens as cleanTokensBase } from '../modules/auth/session.ts';
import { cleanAudit as cleanAuditBase } from '../modules/admin/moderation.ts';
import { MEDIA_DIR } from '../modules/media/files.ts';
import { suggestOperation, suggestTags } from '../modules/posts/tagger.ts';
import { claimDue, fail, finish, pendingCount } from './queue.ts';
import { groupKey, notify } from '../modules/social/notifications.ts';
import { publish } from '../modules/events/socket.ts';
import { upcomingEventReminders } from '../modules/posts/asistencia.ts';
import { dueVerifications } from '../modules/social/direct.ts';
import { fillMarket } from '../modules/posts/post-write.ts';
import { log } from '../../api/telemetry.ts';

type T = Omit<Db, 'transaction'> | Db;

const db = (external?: T): T => {
	return (external ?? orm()) as T;
};

/**
 * Borra tokens vencidos; delega en tokens.cleanTokens con la base activa.
 * Solo vencidos: las filas usadas/revocadas se conservan para la
 * ventana de gracia y la detección de robo (ver searchRawSession).
 * Si falla, tira y el planificador lo aísla sin frenar las demás.
 */
/** Símbolo exportado `cleanTokens`. */
export const cleanTokens = async (external?: T): Promise<number> => {
	return cleanTokensBase(db(external) as Db);
};

/**
 * Purga cuentas con baja voluntaria de más de 30 días: borra el
 * usuario (cascada). La baja de admin no se toca.
 * El plazo se mide con users.deleted_at + 30d (fuente de verdad).
 */
/** Símbolo exportado `purgeAccounts`. */
export const purgeAccounts = async (external?: T): Promise<number> => {
	const d = db(external);
	const wiped = await d
		.delete(users)
		.where(
			and(
				eq(users.deleted, true),
				eq(users.deactivationReason, 'voluntaria'),
				lt(users.deletedAt, sql`now() - interval '30 days'`)
			)
		)
		.returning({ id: users.id });
	return wiped.length;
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

/**
 * Procesa la cola durable (R1): reclama vencidos y despacha por tipo.
 * `etiquetar` corre suggestTags y guarda tags; tipo desconocido se descarta.
 * Un fallo reintenta con backoff (al 5to queda muerto). Devuelve atendidos.
 */
/** Símbolo exportado `processQueue`. */
export const processQueue = async (external?: T): Promise<number> => {
	const claimed = await claimDue(5, external);
	if (claimed.length > 0) log.info('job', { tarea: 'procesarCola', atendidos: claimed.length, encolados: await pendingCount(external) });
	for (const job of claimed) {
		try {
			if (job.kind === 'etiquetar') {
				const p = job.payload as { postId?: unknown; text?: unknown; offer?: unknown };
				if (typeof p.postId === 'string' && typeof p.text === 'string') {
					const tags = await suggestTags(p.text);
					if (tags.length > 0)
						await db(external).update(posts).set({ tags }).where(eq(posts.id, p.postId));
					await fillMarket(p.postId, typeof p.offer === 'string' && p.offer.trim() ? p.offer : p.text, external);
				}
			}
			await finish(job.id, external);
		} catch (e) {
			await fail(job.id, e instanceof Error ? e.message : String(e), external);
		}
	}
	return claimed.length;
};

/**
 * Abre la votación bilateral de los volátiles vencidos (VOL-03).
 * Marca verificacion (intento+1, votos en null) y avisa a ambos sin duplicar
 * sin leer (la agrupa_clave trato:id frena el re-aviso).
 * Devuelve avisos procesados (creados o ya existentes sin leer).
 */
/** Símbolo exportado `verifyDeals`. */
export const verifyDeals = async (external?: T): Promise<number> => {
	void external;
	let done = 0;
	for (const v of await dueVerifications()) {
		await orm().update(conversations).set({ status: 'verificacion', round: sql`${conversations.round} + 1`, voteA: null, voteB: null }).where(eq(conversations.id, v.convId));
		for (const uid of v.userIds) {
			const r = await notify({
				destinatario: uid,
				type: 'verificacion',
				objectType: 'conversacion',
				objectId: v.convId,
				agrupaKey: groupKey('trato', v.convId)
			});
			if (r) done++;
		}
		for (const uid of v.userIds) {
			try {
				await publish(uid, { type: 'verificacion', datos: { conversacion_id: v.convId } });
			} catch { /* un lado sordo no frena */ }
		}
	}
	return done;
};

/**
 * Avisa a los confirmados de eventos que empiezan en 24h (SIT-143).
 * Sin duplicados sin leer: la agrupa_clave evento:id frena el re-aviso.
 * Devuelve avisos procesados (creados o ya existentes sin leer).
 */
/** Símbolo exportado `remindEvents`. */
export const remindEvents = async (external?: T): Promise<number> => {
	void external;
	let done = 0;
	for (const ev of await upcomingEventReminders()) {
		for (const uid of ev.userIds) {
			const r = await notify({
				destinatario: uid,
				type: 'evento_manana',
				actor: ev.authorId,
				objectType: 'posta',
				objectId: ev.postId,
				agrupaKey: groupKey('evento', ev.postId)
			});
			if (r) done++;
		}
	}
	return done;
};

/** Tareas periódicas de infraestructura (limpieza y purga) con su intervalo. */
export const TASKS_INFRA05 = [
	{ nombre: 'limpiarTokens', everyMs: 60 * 60 * 1000, fn: cleanTokens },
	{ nombre: 'purgarCuentas', everyMs: 24 * 60 * 60 * 1000, fn: purgeAccounts },
	{ nombre: 'purgarPostasVencidas', everyMs: 24 * 60 * 60 * 1000, fn: purgeExpiredPosts },
	{ nombre: 'limpiarMedios', everyMs: 24 * 60 * 60 * 1000, fn: cleanMedia },
	{ nombre: 'limpiarNotificaciones', everyMs: 24 * 60 * 60 * 1000, fn: cleanNotifications },
	{ nombre: 'limpiarAuditoria', everyMs: 24 * 60 * 60 * 1000, fn: cleanAudit },
	{ nombre: 'procesarCola', everyMs: 15 * 1000, fn: processQueue },
	{ nombre: 'avisarEventos', everyMs: 60 * 60 * 1000, fn: remindEvents },
	{ nombre: 'verificarTratos', everyMs: 60 * 60 * 1000, fn: verifyDeals }
] as const;
