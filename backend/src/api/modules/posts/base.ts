// TYPE: Functional
// ROLE: Base de postas: guards, plantillas, estilo y mesa de reportes.
// RESPONSIBILITY: Ownership, catálogo de plantillas, estilo y reportes.
// DEFINES: ver marcadores por bloque.
import { deleteOwn, editWithDeadline, validateBody } from '../../../api/modules/social/index.ts';
import { ownerOfObject } from '../../../api/report-target.ts';
import { log } from '../../../api/telemetry.ts';
import { isCanal } from '../../../contracts/canales.ts';
import { extractText, type Doc } from '../../../contracts/doc.ts';
import { CURRENCIES, MESSAGE_LIMITS, POST_LIMITS, PhotoUrlSchema, REPORT_LIMITS, REPORT_OBJECT, REPORT_REASON, REPORT_STATUS, RESPONSE_TYPES, fieldError, isCanalVerb, isResponseAmount, isResponseType, type ReportObject, type ReportReason, type ReportStatus, type ResponseType } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { roles, userAttributes, users } from '../../../schema/auth.ts';
import { groups } from '../../../schema/groups.ts';
import { reports } from '../../../schema/moderation.ts';
import { postItems, postMessages, postViews, posts } from '../../../schema/posts.ts';
import { messageReactions, postInteractions, type InteractionType } from '../../../schema/social.ts';
import { siteAdmin } from '../../authz.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession, userOf } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { type Viewer, visibleTo } from '../../visibility.ts';
import { canActAs } from '../groups/members.ts';
import { and, asc, desc, eq, gt, gte, ilike, inArray, isNull, like, lt, lte, or, sql } from 'drizzle-orm';
import { Context, Next } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { createHmac } from 'node:crypto';
import * as v from 'valibot';
import { or404 } from '../../errors.ts';

// ── guards.ts:  Ownership guards. ──
/**
 * Guard de autoría: deja pasar al autor o a quien puede publicar por el grupo.
 * @returns Middleware Hono (ajena → 403, borrada/inexistente → 404).
 */
export const requireAuthorOrGroupRole = () => {
	return async (c: Context, next: Next): Promise<Response | void> => {
		const me = userOf(c);
		let id: string;
		try {
			id = c.req.param('id') ?? '';
		} catch {
			throw new HTTPException(404, { message: 'No encontrado' });
		}
		let f: { authorId: string; groupId: string | null; deleted: boolean } | undefined;
		try {
			const rows = await orm()
				.select({ authorId: posts.authorId, groupId: posts.groupId, deleted: posts.deleted })
				.from(posts)
				.where(eq(posts.id, id))
				.limit(1);
			f = rows[0];
		} catch {
			throw new HTTPException(404, { message: 'No encontrado' });
		}
		if (!f) throw new HTTPException(404, { message: 'No encontrado' });
		if (f.authorId === me.userId) {
			await next();
			return;
		}
		if (f.groupId) {
			const isAdmin = await siteAdmin(me.userId);
			if (await canActAs(me.userId, f.groupId, 'publicar', isAdmin)) {
				await next();
				return;
			}
		}
		throw new HTTPException(f.deleted ? 404 : 403, {
			message: f.deleted ? 'No encontrado' : 'Sin permiso'
		});
	};
}

// ---- detalle (era services/detalle.ts) ----


// PRIV-02: el detalle resuelve el visor con su rol (el admin siempre ve).
// userId string = compat (rol se lee una vez); Visor = ya resuelto.

// PRIV-02: el detalle resuelve el visor con su rol (el admin siempre ve).
// userId string = compat (rol se lee una vez); Visor = ya resuelto.
/** Símbolo exportado `viewerOf`. */
export const viewerOf = async (userId: string | Viewer | null): Promise<string | Viewer> => {
	if (!userId || typeof userId !== 'string') return userId;
	const rows = await orm()
		.select({ rol: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	return { id: userId, rol: rows[0]?.rol ?? 'user' };
}

// Detalle público (vigente aunque resuelta); 404 único sin oráculo:
// inexistente, borrada, vencida o invisible (PRIV-01: puedeVer) dan el mismo 404.
// La vista cuenta 1 vez por visitante cada 24h (nunca el autor); la lectura
// sale primero y la escritura no la bloquea (se suma después de leer).
// userId opcional: sin sesión mis_adhesiones es [] y guardada es false.
/**
 * Detalle público de la posta (vigente aunque resuelta; cuenta la vista 1 vez por visitante cada 24h).
 * @param id Posta.
 * @param userId Visor (id, Viewer o null).
 * @param ip IP para dedup de vistas.
 * @returns Detalle con adhesiones, guardada y vive_en del autor.
 * @throws HTTPException 404 único si no existe, borrada, vencida o invisible.
 */
/** Símbolo exportado `viewPost`. */

/** Símbolo exportado `visible`. */
export const visible = () => {
	return and(
		eq(posts.deleted, false),
		or(isNull(posts.expiresAt), gt(posts.expiresAt, sql`now()`))
	);
}

/** Símbolo exportado `requireVisiblePost`. */
export const requireVisiblePost = async (id: string): Promise<void> => {
	const rows = await orm()
		.select({ id: posts.id })
		.from(posts)
		.where(and(eq(posts.id, id), visible()))
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
}

/** Propósito volátil (autor+canal de la posta, acceso por id).
 * @param id Posta; @returns Autor y canal, o null si no existe. */
/** Símbolo exportado `purposeOf`. */
export const purposeOf = async (id: string): Promise<{ authorId: string; canal: string } | null> => {
	const rows = await orm().select({ authorId: posts.authorId, canal: posts.canal }).from(posts).where(eq(posts.id, id)).limit(1);
	return rows[0] ?? null;
};

/** Zona escrita de la posta (lugar combinado al publicar).
 * @param id Posta; @returns Lugar o '' si no hay. */
/** Símbolo exportado `placeOf`. */
export const placeOf = async (id: string): Promise<string> => {
	const rows = await orm().select({ place: posts.place }).from(posts).where(eq(posts.id, id)).limit(1);
	return rows[0]?.place?.trim() ?? '';
};

/** Símbolo exportado `postAuthorOf`. */
export const postAuthorOf = async (id: string): Promise<string | null> => {
	const rows = await orm().select({ authorId: posts.authorId }).from(posts).where(eq(posts.id, id)).limit(1);
	return rows[0]?.authorId ?? null;
}

// ── style.ts:  Post style. ──
/**
 * Normaliza el estilo del posta con defaults (borde, intensidad, textura, fuente, tinta).
 * @param v Valor crudo a normalizar.
 * @returns Estilo normalizado.
 * @throws HTTPException 400 si algún campo está fuera de lista.
 */
/** Símbolo exportado `normalizeStyle`. */
export const normalizeStyle = (v: unknown): Record<string, unknown> => {
	const badField = (c: string): HTTPException =>
		new HTTPException(400, { message: 'Datos inválidos: ' + `estilo.${c} inválido` });
	const o = (v !== null && typeof v === 'object' ? v : {}) as Record<string, unknown>;
	const get = (k: string): string | undefined =>
		typeof o[k] === 'string' ? (o[k] as string) : undefined;
	const borde = get('borde') ?? 'recto';
	if (!['recto', 'spikes', 'waves', 'torn'].includes(borde))
		throw badField('borde: vale recto, spikes, waves o torn');
	const intensidad = typeof o['intensidad'] === 'number' ? (o['intensidad'] as number) : 1;
	if (![1, 2, 3].includes(intensidad)) throw badField('intensidad: vale 1, 2 o 3');
	const textura = get('textura') ?? 'papel';
	if (!['papel', 'kraft', 'cuadriculado'].includes(textura))
		throw badField('textura: vale papel, kraft o cuadriculado');
	const fuente = get('fuente') ?? 'texto';
	if (!['display', 'texto', 'mono'].includes(fuente))
		throw badField('fuente: vale display, texto o mono');
	const tinta = get('tinta') ?? 'auto';
	if (!['auto', 'marfil', 'arena', 'celeste', 'menta', 'rosa', 'lila'].includes(tinta)) {
		throw badField('tinta: vale auto, marfil, arena, celeste, menta, rosa o lila');
	}
	return { borde, intensidad, textura, fuente, tinta };
}

// ── reports.ts:  Reports. ──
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
	const dueno = or404(await ownerOfObject(objectType, objectId, { hideDeleted: true }));
	if (dueno === reporterId)
		throw new HTTPException(400, { message: 'Datos inválidos: no podés reportar lo propio' });
	// En mercado publicar para vender es el punto: «spam» no aplica. Lo que sí
	// se puede reportar ahí es repetir lo mismo hasta tapar el muro (`flood`).
	if (motivo === 'spam' && objectType === 'posta') {
		const [posta] = await orm().select({ canal: posts.canal }).from(posts).where(eq(posts.id, objectId)).limit(1);
		if (posta?.canal === 'mercado')
			throw new HTTPException(400, {
				message: 'Datos inválidos: en mercado publicar no es spam; si repite lo mismo, elegí «Inunda el muro»'
			});
	}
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

// ── create-report.ts:  Endpoint POST /reports (single report desk for any object). ──
/** UUID shape: malformed ids are 404 without oracle, same as missing. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * The contract removes all doubt: session write with report quota, object
 * from the allowed list, idempotent (201 new, 200 already reported).
 */
export const CreateReportContract = {
	path: '/reportes/objetos',
	method: 'POST',
	summary: 'Report any object (posta, profile, group, message).',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('reportar')],
	I: [
		{
			from: 'body',
			schema: v.object({
				objeto_tipo: v.string(),
				objeto_id: v.string(),
				motivo: v.string(),
				detalle: v.optional(v.string())
			})
		}
	],
	O: v.looseObject({ reportado: v.boolean() }),
	outcomes: {
		200: 'Ya reportado',
		201: 'Reportado',
	},
	examples: [
		{
			title: 'report a posta',
			sends: { objeto_tipo: 'posta', objeto_id: '0f3b2a1e-...', motivo: 'spam' },
			answers: { reportado: true },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /reports.
 * Mount it with `app.route('/', createReport)`.
 */
export const createReport = defineEndpoint(CreateReportContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const tipo = String(ctx.body['objeto_tipo']);
	const id = String(ctx.body['objeto_id']);
	if (!isReportObject(tipo))
		throw new HTTPException(400, { message: 'Datos inválidos: objeto_tipo vale posta, perfil, grupo, mensaje' });
	if (!UUID.test(id)) throw new HTTPException(404, { message: 'No encontrado' });
	const motivo = validateNewReason(String(ctx.body['motivo']));
	const detalle = validateDetail(ctx.body['detalle'] as string | undefined);
	const nuevo = await reportObject(ctx.user.userId, tipo as ReportObject, id, motivo, detalle);
	return { status: nuevo ? 201 : 200, body: { reportado: true } };
});
