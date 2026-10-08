// TYPE: Functional
// ROLE: Reports.
// RESPONSIBILITY: Vocabulary, validation and report rows.
// Split from api/modules/posts (ex common.ts).


import { log } from '../../../api/telemetry.ts';
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, like, lt, lte, or, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { createHmac } from 'node:crypto';
import type { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { PhotoUrlSchema, CURRENCIES, POST_LIMITS, MESSAGE_LIMITS, fieldError, REPORT_STATUS, REPORT_REASON, REPORT_OBJECT, REPORT_LIMITS, RESPONSE_TYPES, isResponseType, isCategoryVerb, isResponseAmount, type ResponseType, type ReportStatus, type ReportReason, type ReportObject } from '../../../contracts/index.ts';
import { categories, templates, postItems, postMessages, postViews, posts } from '../../../schema/posts.ts';
import { groups } from '../../../schema/groups.ts';
import { messageReactions, postInteractions, type InteractionType } from '../../../schema/social.ts';
import { reports } from '../../../schema/moderation.ts';
import { roles, userAttributes, users } from '../../../schema/auth.ts';
import { validateBody, editWithDeadline, deleteOwn } from '../../../api/modules/social/index.ts';
import { extractText, type Doc } from '../../../contracts/doc.ts';
import { userOf } from '../../middleware/auth.ts';
import { visibleTo, type Viewer } from '../../visibility.ts';

// ---- reports (era services/reports.ts) ----

/**
 * Estados de reporte (pendiente|revisado|descartado).
 */
export const REPORT_STATES = REPORT_STATUS;
/**
 * Motivos de reporte (lista cerrada).
 */
export const REPORT_REASONS = REPORT_REASON;
/**
 * Objetos reportables (posta|perfil|grupo|mensaje).
 */
export const REPORT_OBJECTS = REPORT_OBJECT;

/**
 * Tipos de reporte re-exportados de backend/src/contracts.
 */
export type { ReportStatus, ReportReason, ReportObject };

/**
 * Dice si el valor es un estado de reporte válido.
 * @param e Valor crudo.
 * @returns True si es estado válido.
 */
/** Símbolo exportado `isReportState`. */
export const isReportState = (e: unknown): e is ReportStatus => {
	return typeof e === 'string' && (REPORT_STATES as readonly string[]).includes(e);
}

/**
 * Dice si el valor es un motivo de reporte válido.
 * @param e Valor crudo.
 * @returns True si es motivo válido.
 */
/** Símbolo exportado `isReportReason`. */
export const isReportReason = (e: unknown): e is ReportReason => {
	return typeof e === 'string' && (REPORT_REASONS as readonly string[]).includes(e);
}

/**
 * Dice si el valor es un objeto reportable válido.
 * @param e Valor crudo.
 * @returns True si es objeto válido.
 */
/** Símbolo exportado `isReportObject`. */
export const isReportObject = (e: unknown): e is ReportObject => {
	return typeof e === 'string' && (REPORT_OBJECTS as readonly string[]).includes(e);
}

// Motivo de la lista cerrada; fuera de lista es 400 con campo.
/**
 * Valida el motivo contra la lista cerrada.
 * @param raw Valor crudo.
 * @returns Motivo válido.
 * @throws HTTPException 400 si está fuera de lista.
 */
/** Símbolo exportado `validateNewReason`. */
export const validateNewReason = (raw: unknown): ReportReason => {
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!isReportReason(t))
		throw new HTTPException(400, {
			message: `Datos inválidos: motivo vale ${REPORT_REASONS.join(', ')}`
		});
	return t;
}

// Detalle opcional de hasta 200 caracteres; más largo es 400 con campo.
/**
 * Valida el detalle opcional del reporte (hasta 200 caracteres).
 * @param raw Valor crudo.
 * @returns Detalle o null si vacío.
 * @throws HTTPException 400 si excede el largo.
 */
/** Símbolo exportado `validateDetail`. */
export const validateDetail = (raw: unknown): string | null => {
	if (raw === undefined || raw === null || raw === '') return null;
	const t = typeof raw === 'string' ? raw.trim() : '';
	if (!t) return null;
	if (t.length > REPORT_LIMITS.detalle.max)
		throw new HTTPException(400, {
			message: 'Datos inválidos: detalle debe medir hasta 200 caracteres'
		});
	return t;
}

// Dueño de cada objeto para el anti-autorreporte: posta su autor, perfil
// el propio usuario, grupo su creador, mensaje su autor (aunque el objeto
// esté oculto preventivo/manual: los reportes siguen contando en la cola).
// Solo ausente de verdad es null (404 sin oráculo).
const reportOwnerOf = async (objectType: ReportObject, objectId: string): Promise<string | null> => {
	if (objectType === 'posta') {
		const f = await orm().select({ a: posts.authorId }).from(posts).where(eq(posts.id, objectId)).limit(1);
		return f[0]?.a ?? null;
	}
	if (objectType === 'perfil') {
		const f = await orm().select({ a: users.id }).from(users).where(and(eq(users.id, objectId), eq(users.deleted, false))).limit(1);
		return f[0]?.a ?? null;
	}
	if (objectType === 'grupo') {
		const f = await orm().select({ a: groups.createdBy }).from(groups).where(and(eq(groups.id, objectId), eq(groups.deleted, false))).limit(1);
		return f[0]?.a ?? null;
	}
	const f = await orm().select({ a: postMessages.authorId }).from(postMessages).where(eq(postMessages.id, objectId)).limit(1);
	return f[0]?.a ?? null;
}

// Reporta idempotente en la tabla única: si ya reportó devuelve false (200),
// si no true (201). Lo propio es 400; objeto ausente es 404.
// MOD-02/D-15: tras insertar, si hay ≥3 reporteros distintos con cuenta de
// ≥7 días y el objeto es posta o mensaje visible, se oculta preventivo con
// el mismo mecanismo que ocultar manual (deleted/deleted_at) para que
// descartar lo levante igual.
/**
 * Reporta un objeto en la tabla única (idempotente: ya reportado → false).
 * @param reporterId Quien reporta.
 * @param objectType Tipo de objeto.
 * @param objectId Id del objeto.
 * @param motivo Motivo de lista cerrada.
 * @param detalle Detalle opcional.
 * @returns True si se creó, false si ya había reportado.
 * @throws HTTPException 400 si es lo propio; 404 si el objeto no existe.
 */
/** Símbolo exportado `reportObject`. */
export const reportObject = async (
	reporterId: string,
	objectType: ReportObject,
	objectId: string,
	motivo: ReportReason,
	detalle: string | null
): Promise<boolean> => {
	const dueno = await reportOwnerOf(objectType, objectId);
	if (!dueno) throw new HTTPException(404, { message: 'No encontrado' });
	if (dueno === reporterId)
		throw new HTTPException(400, { message: 'Datos inválidos: no podés reportObject lo propio' });
	const existe = await orm()
		.select({ id: reports.id })
		.from(reports)
		.where(and(eq(reports.objectType, objectType), eq(reports.objectId, objectId), eq(reports.reporterId, reporterId)))
		.limit(1);
	if (existe[0]) return false;
	const ins = await orm()
		.insert(reports)
		.values({ objectType: objectType, objectId: objectId, reporterId, reason: motivo, detail: detalle })
		.onConflictDoNothing()
		.returning({ id: reports.id });
	if (ins.length === 0) return false;
	// MOD-02/D-15: perfil y grupo no se ocultan automático, requieren
	// revisión manual; sus reportes quedan en la cola.
	if (objectType === 'perfil' || objectType === 'grupo') return true;
	const aged = await orm()
		.select({ n: sql<string>`COUNT(DISTINCT ${reports.reporterId})`.as('n') })
		.from(reports)
		.innerJoin(users, eq(users.id, reports.reporterId))
		.where(
			and(
				eq(reports.objectType, objectType),
				eq(reports.objectId, objectId),
				sql`${users.createdAt} <= now() - interval '7 days'`
			)
		);
	if (Number(aged[0]?.n ?? 0) >= 3) {
		// Mismo mecanismo que ocultar manual para que descartar lo levante.
		if (objectType === 'posta')
			await orm().update(posts).set({ deleted: true, deletedAt: sql`now()` }).where(and(eq(posts.id, objectId), eq(posts.deleted, false)));
		else
			await orm().update(postMessages).set({ deleted: true, deletedAt: sql`now()` }).where(and(eq(postMessages.id, objectId), eq(postMessages.deleted, false)));
	}
	return true;
}

// Lista paginada de reports de posts desde la tabla única (limit/offset ya
// acotados por paginacion(), base admin). Forma igual que antes + detalle.
// estado filtra por allowlist (pendiente|revisado|descartado); inválido es 400.
/**
 * Lista paginada de reportes de postas (filtro de estado por allowlist).
 * @param limit Cuántas traer.
 * @param offset Desde dónde.
 * @param estado Estado opcional.
 * @returns Filas y total.
 * @throws HTTPException 400 si el estado es inválido.
 */
/** Símbolo exportado `listReportRows`. */
export const listReportRows = async (
	limit: number,
	offset: number,
	estado?: string
): Promise<{ rows: Record<string, unknown>[]; total: string }> => {
	const e = (estado ?? '').trim();
	if (e && !isReportState(e))
		throw new HTTPException(400, {
			message: `Datos inválidos: estado vale ${REPORT_STATES.join(', ')}`
		});
	const conds = [eq(reports.objectType, 'posta')];
	if (e) conds.push(eq(reports.status, e as ReportStatus));
	const rows = await orm()
		.select({
			id: reports.id,
			posta_id: reports.objectId,
			posta_doc: posts.doc,
			reporter_id: reports.reporterId,
			reporter_username: users.username,
			motivo: reports.reason,
			detalle: reports.detail,
			estado: reports.status,
			created_at: reports.createdAt
		})
		.from(reports)
		.innerJoin(posts, eq(posts.id, reports.objectId))
		.innerJoin(users, eq(users.id, reports.reporterId))
		.where(and(...conds))
		.orderBy(desc(reports.createdAt))
		.limit(limit)
		.offset(offset);
	const count = await orm().select({ total: sql<string>`COUNT(*)`.as('total') }).from(reports).where(and(...conds));
	const mapped = rows.map((r) => {
		const { posta_doc, ...rest } = r as Record<string, unknown> & { posta_doc: unknown };
		const text = extractText((posta_doc ?? []) as Doc).split('\n')[0]?.slice(0, 120) ?? '';
		return { ...rest, posta_titulo: text };
	});
	return { rows: mapped, total: String(count[0]?.total ?? '0') };
}

// Fila de reporte por id; ausente es 404. Lo usa PATCH /admin/reports/:id
// (MOD-03) para resolver el objeto antes de delegar en actuar().
/**
 * Fila de reporte por id (tipo y objeto).
 * @param id Reporte.
 * @returns Tipo de objeto y su id.
 * @throws HTTPException 404 si no existe.
 */
/** Símbolo exportado `reportById`. */
export const reportById = async (id: string): Promise<{ objectType: ReportObject; objectId: string }> => {
	const rows = await orm()
		.select({ objectType: reports.objectType, objectId: reports.objectId })
		.from(reports)
		.where(eq(reports.id, id))
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return rows[0] as { objectType: ReportObject; objectId: string };
}

// Cambia el estado con allowlist; estado fuera de lista es 400, id ausente es 404.
/**
 * Cambia el estado de un reporte (allowlist).
 * @param id Reporte.
 * @param estadoRaw Estado crudo.
 * @returns Fila actualizada.
 * @throws HTTPException 400 si el estado es inválido; 404 si no existe.
 */
/** Símbolo exportado `changeReportStatus`. */
export const changeReportStatus = async (
	id: string,
	estadoRaw: string
): Promise<Record<string, unknown>> => {
	const estado = String(estadoRaw ?? '').trim();
	if (!isReportState(estado))
		throw new HTTPException(400, {
			message: `Datos inválidos: estado vale ${REPORT_STATES.join(', ')}`
		});
	const devueltas = await orm()
		.update(reports)
		.set({ status: estado })
		.where(eq(reports.id, id))
		.returning({ id: reports.id });
	if (devueltas.length === 0) throw new HTTPException(404, { message: 'No encontrado' });
	const rows = await orm()
		.select({
			id: reports.id,
			posta_id: reports.objectId,
			reporter_id: reports.reporterId,
			motivo: reports.reason,
			detalle: reports.detail,
			estado: reports.status,
			created_at: reports.createdAt
		})
		.from(reports)
		.where(eq(reports.id, id))
		.limit(1);
	return rows[0] as Record<string, unknown>;
}

