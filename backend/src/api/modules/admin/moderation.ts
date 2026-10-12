// TYPE: Functional
// ROLE: Moderation queue: reports, actions and audit.
// RESPONSIBILITY: Queue service, report list, resolve, lift and audit log.
// DEFINES: ver marcadores por bloque.
import { ownerOfObject } from '../../../api/report-target.ts';
import { log } from '../../../api/telemetry.ts';
import { MODERATION_LIMITS } from '../../../contracts/index.ts';
import { Db, orm } from '../../../db.ts';
import { roles, users } from '../../../schema/auth.ts';
import { groups } from '../../../schema/groups.ts';
import { reports } from '../../../schema/moderation.ts';
import { postMessages, posts } from '../../../schema/posts.ts';
import { auditLog } from '../../../schema/system.ts';
import { nowMs } from '../../../time.ts';
import { Contract, OffsetPage } from '../../contract.ts';
import { enforceOrigin, ipOf, requireRole } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { revokeUser } from '../auth/session.ts';
import { changeReportStatus, isReportObject, listReportRows, reportById, type ReportObject } from '../posts/base.ts';
import { groupKey, notify } from '../social/notifications.ts';
import { and, desc, eq, gte, lt, lte, ne, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── moderation.ts:  Cola de moderación. ──
/** Acciones de moderación disponibles sobre un objeto reportado. */
export const MOD_ACTIONS = [
	'descartar',
	'ocultar',
	'restaurar',
	'advertir',
	'suspender',
	'baja'
] as const;

/** Acción de moderación válida (un valor de `MOD_ACTIONS`). */
export type ModAction = (typeof MOD_ACTIONS)[number];

/**
 * Dice si un valor es una acción de moderación válida.
 * @param a - Valor a evaluar.
 * @returns `true` si es una `ModAction`.
 */
/** Símbolo exportado `isModAction`. */
export const isModAction = (a: unknown): a is ModAction => {
	return typeof a === 'string' && (MOD_ACTIONS as readonly string[]).includes(a);
}

// La cola agrupa reports pendientes por objeto: contenido, motivos, cantidad
// y autor con su historial (reports previos contra él y suspensiones).
// Propósito: el admin decide con contexto en una sola llamada.
/**
 * Arma la cola de moderación: reports pendientes agrupados por objeto, con autor e historial.
 * @returns Entradas por objeto con cantidad, motivos y contexto del autor.
 */
export const fetchQueue = async (): Promise<Record<string, unknown>[]> => {
	const rows = await orm()
		.select({
			objectType: reports.objectType,
			objectId: reports.objectId,
			motivo: reports.reason,
			details: reports.detail,
			reporterId: reports.reporterId,
			createdAt: reports.createdAt
		})
		.from(reports)
		.where(eq(reports.status, 'pendiente'))
		.orderBy(desc(reports.createdAt));
	const byObject = new Map<string, (typeof rows)[number][]>();
	for (const r of rows) {
		const k = `${r.objectType}:${r.objectId}`;
		const group = byObject.get(k);
		if (group) group.push(r);
		else byObject.set(k, [r]);
	}
	const output: Record<string, unknown>[] = [];
	for (const [key, entries] of byObject) {
		const [objectType, objectId] = key.split(':') as [ReportObject, string];
		const owner = await ownerOfObject(objectType, objectId);
		let history: Record<string, unknown> = { reportes_previos: 0, suspendido_hasta: null };
		if (owner) {
			const previous = await orm()
				.select({ n: sql<string>`COUNT(*)`.as('n') })
				.from(reports)
				.where(and(ne(reports.status, 'pendiente'), sql`${reports.objectId} IN (SELECT "postas"."id" FROM "postas" WHERE "postas"."author_id" = ${owner}::uuid)`));
			const userRows = await orm()
				.select({ h: users.suspendedUntil, m: users.suspensionReason })
				.from(users)
				.where(eq(users.id, owner))
				.limit(1);
			history = { reportes_previos: Number(previous[0]?.n ?? 0), suspendido_hasta: userRows[0]?.h ?? null, motivo: userRows[0]?.m ?? null };
		}
		output.push({
			objeto_tipo: objectType,
			objeto_id: objectId,
			n_reportes: entries.length,
			motivos: [...new Set(entries.map((r) => r.motivo))],
			reports: entries,
			autor_id: owner,
			historial: history
		});
	}
	return output;
}

// Aplica la acción sobre el objeto y cierra sus reports pendientes con
// quién, cuándo y qué. Si falla, nada se cerró (transacción única).
// Advertir y suspender notifican al afectado (SOC-06 tipo moderacion).
// Un admin no actúa sobre sí mismo ni sobre otro admin (403).
/**
 * Aplica una acción de moderación sobre el objeto y cierra sus reports pendientes en una transacción.
 * @param adminId - Admin que actúa.
 * @param ip - IP del admin para la auditoría.
 * @param objectType - Tipo de objeto reportado.
 * @param objectId - Id del objeto reportado.
 * @param action - Acción a aplicar.
 * @param opts - Motivo obligatorio y días (para suspender).
 * @returns Tipo, id y autor del objeto más la acción aplicada.
 * @throws HTTPException 400 si el motivo falta o la acción no vale para el tipo; 403 si actúa sobre sí mismo u otro admin; 404 si no existe.
 */
/** Símbolo exportado `applyModeration`. */
export const applyModeration = async (
	adminId: string,
	ip: string,
	objectType: ReportObject,
	objectId: string,
	action: ModAction,
	opts?: { motivo?: string; dias?: number }
): Promise<Record<string, unknown>> => {
	const owner = await ownerOfObject(objectType, objectId);
	if (!owner) throw new HTTPException(404, { message: 'No encontrado' });
	if (owner === adminId) throw new HTTPException(403, { message: 'Sin permiso' });
	const r = await orm()
		.select({ rol: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, owner))
		.limit(1);
	if (r[0]?.rol === 'admin') throw new HTTPException(403, { message: 'Sin permiso' });

	const reason = (opts?.motivo ?? '').trim().slice(0, MODERATION_LIMITS.motivo.max) || null;
	// MOD-03 CA-MOD-03-01: toda acción exige motivo (400 sin él).
	if (!reason) throw new HTTPException(400, { message: 'Datos inválidos: el motivo es obligatorio' });

	if (action === 'ocultar' && objectType !== 'posta' && objectType !== 'mensaje')
		throw new HTTPException(400, { message: 'Datos inválidos: solo posts y mensajes se ocultan' });
	if (action === 'restaurar' && objectType !== 'posta' && objectType !== 'mensaje')
		throw new HTTPException(400, { message: 'Datos inválidos: solo posts y mensajes se restauran' });
	if (action === 'suspender') {
		const days = opts?.dias ?? 7;
		if (!Number.isInteger(days) || days < 1 || days > 365)
			throw new HTTPException(400, { message: 'Datos inválidos: los días van de 1 a 365' });
	}

	await orm().transaction(async (t) => {
		if (action === 'descartar') {
			// MOD-02 CA-MOD-02-01: descartar levanta el ocultamiento
			// (preventivo o manual) del objeto reportado.
			if (objectType === 'posta')
				await t.update(posts).set({ deleted: false, deletedAt: null }).where(eq(posts.id, objectId));
			else if (objectType === 'mensaje')
				await t.update(postMessages).set({ deleted: false, deletedAt: null }).where(eq(postMessages.id, objectId));
		} else if (action === 'ocultar') {
			if (objectType === 'posta')
				await t.update(posts).set({ deleted: true, deletedAt: sql`now()` }).where(eq(posts.id, objectId));
			else
				await t.update(postMessages).set({ deleted: true, deletedAt: sql`now()` }).where(eq(postMessages.id, objectId));
		} else if (action === 'restaurar') {
			if (objectType === 'posta')
				await t.update(posts).set({ deleted: false, deletedAt: null }).where(eq(posts.id, objectId));
			else
				await t.update(postMessages).set({ deleted: false, deletedAt: null }).where(eq(postMessages.id, objectId));
			await t.update(users).set({ suspendedUntil: null, suspensionReason: null }).where(eq(users.id, owner));
		} else if (action === 'suspender') {
			const days = opts?.dias ?? 7;
			const until = new Date(nowMs() + days * 24 * 60 * 60 * 1000);
			await t.update(users).set({ suspendedUntil: until, suspensionReason: reason }).where(eq(users.id, owner));
		} else if (action === 'baja') {
			await t
				.update(users)
				.set({ deleted: true, deletedAt: sql`now()`, deactivationReason: 'admin', suspendedUntil: null, suspensionReason: null })
				.where(and(eq(users.id, owner), eq(users.deleted, false)));
		}
		await t
			.update(reports)
			.set({ status: action === 'descartar' ? 'descartado' : 'revisado', resolvedBy: adminId, resolvedAt: sql`now()`, action: action })
			.where(and(eq(reports.objectType, objectType), eq(reports.objectId, objectId), eq(reports.status, 'pendiente')));
	});
	// Fuera de la transacción: revocar sesiones y notify (si fallan, la
	// acción igual quedó; se reintenta o se registra en el log).
	if (action === 'suspender' || action === 'baja') {
		try {
			await revokeUser(owner, 'session');
		} catch (e) {
			log.info(JSON.stringify({ evento: 'revocar sesiones falló tras moderación', userId: owner, accion: action, error: String(e) }));
		}
	}
	if (action === 'advertir' || action === 'suspender') {
		try {
			await notify({ destinatario: owner, type: 'moderacion', actor: adminId, objectType: objectType, objectId: objectId, agrupaKey: groupKey('moderacion', action, owner) });
		} catch (e) {
			log.info(JSON.stringify({ evento: 'notify moderación falló', userId: owner, accion: action, error: String(e) }));
		}
	}
	// MOD-03: constancia inalterable de la acción (reemplaza el log suelto).
	await audit(adminId, `moderacion_${action}`, { tipo: objectType, id: objectId }, { motivo: reason, dias: opts?.dias ?? null }, ip);
	return { objeto_tipo: objectType, objeto_id: objectId, action: action, autor_id: owner };
}

// Levanta una suspensión antes del plazo (restaurar también lo hace).
/**
 * Levanta la suspensión de un usuario antes del plazo.
 * @param adminId - Admin que actúa.
 * @param ip - IP del admin para la auditoría.
 * @param userId - Usuario suspendido.
 * @returns Id del usuario y acción aplicada.
 * @throws HTTPException 403 si actúa sobre sí mismo; 404 si no existe.
 */
/** Símbolo exportado `liftUserSuspension`. */
export const liftUserSuspension = async (adminId: string, ip: string, userId: string): Promise<Record<string, unknown>> => {
	if (userId === adminId) throw new HTTPException(403, { message: 'Sin permiso' });
	const updated = await orm()
		.update(users)
		.set({ suspendedUntil: null, suspensionReason: null })
		.where(eq(users.id, userId))
		.returning({ id: users.id });
	if (!updated[0]) throw new HTTPException(404, { message: 'No encontrado' });
	await audit(adminId, 'moderacion_levantar_suspension', { tipo: 'usuario', id: userId }, null, ip);
	return { user_id: userId, action: 'levantar-suspension' };
}

// ¿Suspensión vigente? null = puede pasar; el hasta = bloqueado.

// ── list-queue.ts:  Endpoint GET /admin/moderacion (pending queue grouped by object, admin only). ──
/**
 * The contract removes all doubt: admin-only read, no inputs,
 * answers the pending groups with their history.
 */
export const ListQueueContract = {
	path: '/admin/veredictos',
	method: 'GET',
	summary: 'Pending moderation queue grouped by object (admin).',
	tags: ['admin'],
	guards: [requireRole('admin')],
	I: [],
	O: v.array(v.unknown()),
	outcomes: {
		200: 'OK',
	},
	examples: [{ title: 'cola', answers: [{ objeto_tipo: 'posta' }] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /admin/moderacion.
 * Mount it with `app.route('/', listQueue)`.
 */
export const listQueue = defineEndpoint(ListQueueContract, async (ctx) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return fetchQueue();
});

// ── list-reports.ts:  Endpoint GET /admin/reports (paginated report list, admin only). ──
const ReportsQuery = v.object({ estado: v.optional(v.string()) });

/**
 * The contract removes all doubt: admin-only read, offset page from the
 * admin caps (def 20, max 100); estado filters, an invalid one is 400.
 */
export const ListReportsContract = {
	path: '/admin/reportes/objetos',
	method: 'GET',
	summary: 'List reports with posta and reporter (admin).',
	tags: ['admin'],
	guards: [requireRole('admin')],
	page: { kind: 'offset', def: 20, max: 100 },
	I: [{ from: 'query', schema: ReportsQuery }],
	O: v.array(v.unknown()),
	outcomes: {
		200: 'OK',
	},
	examples: [{ title: 'reports', answers: [{ id: '0f3b2a1e-...' }] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /admin/reports.
 * Mount it with `app.route('/', listReports)`.
 */
export const listReports = defineEndpoint(ListReportsContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const { rows, total } = await listReportRows(page.limit, page.offset, ctx.query['estado'] as string | undefined);
	// Same headers the legacy paginado() set: total plus whether more remains.
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return rows;
});

// ── resolve-report.ts:  Endpoints PATCH /admin/reportes/:id y POST /admin/moderacion/actuar (solo admin). ──
/**
 * Normalizes the legacy aliases: dar_de_baja / dar-baja / dar de baja → baja.
 * Only here so both spellings keep answering the same action.
 */
/** Símbolo exportado `normalizeAction`. */
const normalizeAction = (raw: unknown): string => {
	const clean = String(raw ?? '').trim();
	if (clean === 'dar_de_baja' || clean === 'dar-baja' || clean === 'dar de baja') return 'baja';
	return clean;
};

const ActuarBody = v.object({
	objeto_tipo: v.string(),
	objeto_id: v.string(),
	accion: v.string(),
	motivo: v.optional(v.string()),
	dias: v.optional(v.number())
});

/**
 * The contract removes all doubt: admin-only write; one action closes every
 * report on the object. Unknown object or action is 400 with field.
 */
export const ModerateActContract = {
	path: '/admin/veredictos',
	method: 'POST',
	summary: 'Apply a moderation action on an object (admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
	I: [{ from: 'body', schema: ActuarBody }],
	O: v.unknown(),
	outcomes: {
		200: 'Acción aplicada',
	},
	examples: [
		{
			title: 'oculta',
			sends: { objeto_tipo: 'posta', objeto_id: '0f3b2a1e-...', accion: 'ocultar', motivo: 'spam' },
			answers: { id: '0f3b2a1e-...' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /admin/moderacion/actuar.
 * Mount it with `app.route('/', moderateAct)`.
 */
export const moderateAct = defineEndpoint(ModerateActContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = ctx.body as { objeto_tipo: string; objeto_id: string; accion: string; motivo?: string; dias?: number };
	if (!isReportObject(body.objeto_tipo))
		throw new HTTPException(400, {
			message: 'Datos inválidos: objeto desconocido',
			cause: { field: 'objeto_tipo' }
		});
	const action = normalizeAction(body.accion);
	if (!isModAction(action))
		throw new HTTPException(400, {
			message: 'Datos inválidos: acción desconocida',
			cause: { field: 'accion' }
		});
	return applyModeration(ctx.user.userId, ipOf(c), body.objeto_tipo, body.objeto_id, action, {
		motivo: body.motivo,
		dias: body.dias
	});
});

const ReportIdParams = v.object({ id: v.pipe(v.string(), v.uuid()) });

const ReportEstadoBody = v.object({
	estado: v.optional(v.string()),
	accion: v.optional(v.string()),
	motivo: v.optional(v.string()),
	dias: v.optional(v.number())
});

/**
 * The contract removes all doubt: admin-only write, uuid param (malformed →
 * 404 without oracle); with accion it moderates the reported object, without
 * it only changes the state from the allowlist.
 */
/** Símbolo exportado `UpdateReportContract`. */
export const UpdateReportContract = {
	path: '/admin/reportes/objetos/:id',
	method: 'PATCH',
	summary: 'Change a report state or moderate its object (admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
	I: [
		{ from: 'params', schema: ReportIdParams },
		{ from: 'body', schema: ReportEstadoBody }
	],
	O: v.unknown(),
	outcomes: {
		200: 'Resuelto',
	},
	examples: [{ title: 'revisa', sends: { estado: 'revisado' }, answers: { id: '0f3b2a1e-...' } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /admin/reports/:id.
 * Mount it with `app.route('/', updateReport)`.
 */
export const updateReport = defineEndpoint(UpdateReportContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const id = String(ctx.params['id']);
	const body = ctx.body as { estado?: string; accion?: string; motivo?: string; dias?: number };
	if (body.accion !== undefined) {
		const action = normalizeAction(body.accion);
		if (!isModAction(action))
			throw new HTTPException(400, {
				message: 'Datos inválidos: acción desconocida',
				cause: { field: 'accion' }
			});
		const rep = await reportById(id);
		return applyModeration(ctx.user.userId, ipOf(c), rep.objectType, rep.objectId, action, {
			motivo: body.motivo,
			dias: body.dias
		});
	}
	const row = await changeReportStatus(id, body.estado ?? '');
	await audit(ctx.user.userId, 'reporte_resuelto', { tipo: 'reporte', id }, { estado: body.estado }, ipOf(c));
	return row;
});

// ── lift-suspension.ts:  Endpoint POST /admin/moderacion/levantar (lift a suspension early, admin only). ──
const LevantarBody = v.object({ user_id: v.string() });

/**
 * The contract removes all doubt: admin-only write, lifts the suspension
 * before its term, answers the updated row.
 */
export const LiftSuspensionContract = {
	path: '/admin/veredictos/levantar',
	method: 'POST',
	summary: 'Lift a suspension before its term (admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
	I: [{ from: 'body', schema: LevantarBody }],
	O: v.unknown(),
	outcomes: {
		200: 'Suspensión levantada',
	},
	examples: [{ title: 'levanta', sends: { user_id: '0f3b2a1e-...' }, answers: { id: '0f3b2a1e-...' } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /admin/moderacion/levantar.
 * Mount it with `app.route('/', liftSuspension)`.
 */
export const liftSuspension = defineEndpoint(LiftSuspensionContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return liftUserSuspension(ctx.user.userId, ipOf(c), String(ctx.body['user_id']));
});

// ── audit.ts:  Auditoría de acciones admin. ──
/** Objeto afectado por una acción auditada (tipo e id). */
export type AuditedObject = {
	tipo?: string | null;
	id?: string | null;
}

type T = Omit<Db, 'transaction'> | Db;
const db = (external?: T): T => {
	return (external ?? orm()) as T;
}

// Propósito: deja constancia inalterable de una acción admin. Si la
// inserción falla, lo lleva al log sin romper la acción principal.
/**
 * Deja constancia inalterable de una acción admin; si falla, lo lleva al log sin romper la acción.
 * @param actorId - Admin que actúa (o `null`).
 * @param action - Nombre de la acción.
 * @param object - Objeto afectado (tipo e id).
 * @param details - Detalle extra a guardar.
 * @param ip - IP del actor.
 * @param external - Conexión externa para usar dentro de una transacción.
 */
/** Símbolo exportado `audit`. */
export const audit = async (
	actorId: string | null,
	action: string,
	object?: AuditedObject,
	details?: Record<string, unknown> | null,
	ip?: string | null,
	external?: T
): Promise<void> => {
	try {
		await db(external)
			.insert(auditLog)
			.values({
				actorId,
				action: action,
				objectType: object?.tipo ?? null,
				objectId: object?.id ? String(object.id) : null,
				detail: (details ?? null) as never,
				ip: ip ?? null
			} as never);
	} catch (e) {
		log.info(JSON.stringify({ evento: 'auditoría falló', accion: action, error: String(e) }));
	}
}

// Propósito: purga registros con más de 1 año (retención mínima MOD-03).
/**
 * Purga los registros de auditoría con más de un año (retención mínima).
 * @param external - Conexión externa opcional.
 * @returns Cantidad de registros purgados.
 */
/** Símbolo exportado `cleanAudit`. */
export const cleanAudit = async (external?: T): Promise<number> => {
	const d = db(external);
	const rows = await d
		.delete(auditLog)
		.where(lt(auditLog.createdAt, sql`now() - interval '1 year'`))
		.returning({ id: auditLog.id });
	return rows.length;
}

// ── list-audit.ts:  Endpoint GET /admin/auditLog (paginated audit log with filters, admin only). ──
const AuditQuery = v.object({
	accion: v.optional(v.string()),
	actor: v.optional(v.string()),
	desde: v.optional(v.string()),
	hasta: v.optional(v.string())
});

/**
 * The contract removes all doubt: admin-only read, offset page from the
 * admin caps (def 20, max 100), filters by action/actor/date; a bad date
 * is 400 with field. Read-only: no write ever touches the audit log.
 */
/** Símbolo exportado `ListAuditContract`. */
export const ListAuditContract = {
	path: '/admin/auditoria/eventos',
	method: 'GET',
	summary: 'List audit records with filters (admin).',
	tags: ['admin'],
	guards: [requireRole('admin')],
	page: { kind: 'offset', def: 20, max: 100 },
	I: [{ from: 'query', schema: AuditQuery }],
	O: v.array(v.unknown()),
	outcomes: {
		200: 'OK',
	},
	examples: [{ title: 'auditoría', answers: [{ id: '0f3b2a1e-...' }] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /admin/auditLog.
 * Mount it with `app.route('/', listAudit)`.
 */
export const listAudit = defineEndpoint(ListAuditContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const q = ctx.query as { accion?: string; actor?: string; desde?: string; hasta?: string };
	const conditions = [];
	if (q.accion?.trim()) conditions.push(eq(auditLog.action, q.accion.trim()));
	if (q.actor?.trim()) conditions.push(eq(auditLog.actorId, q.actor.trim()));
	if (q.desde?.trim()) {
		const startDate = new Date(q.desde.trim());
		if (Number.isNaN(startDate.getTime()))
			throw new HTTPException(400, {
				message: 'Datos inválidos: desde no es fecha',
				cause: { field: 'desde' }
			});
		conditions.push(gte(auditLog.createdAt, startDate));
	}
	if (q.hasta?.trim()) {
		const endDate = new Date(q.hasta.trim());
		if (Number.isNaN(endDate.getTime()))
			throw new HTTPException(400, {
				message: 'Datos inválidos: hasta no es fecha',
				cause: { field: 'hasta' }
			});
		conditions.push(lte(auditLog.createdAt, endDate));
	}
	const whereClause = conditions.length > 0 ? and(...conditions) : undefined;
	const rows = await orm()
		.select({
			id: auditLog.id,
			actor_id: auditLog.actorId,
			accion: auditLog.action,
			objeto_tipo: auditLog.objectType,
			objeto_id: auditLog.objectId,
			detalle: auditLog.detail,
			ip: auditLog.ip,
			created_at: auditLog.createdAt
		})
		.from(auditLog)
		.where(whereClause)
		.orderBy(desc(auditLog.createdAt))
		.limit(page.limit)
		.offset(page.offset);
	const total = await orm()
		.select({ n: sql<string>`COUNT(*)`.as('n') })
		.from(auditLog)
		.where(whereClause);
	// Same headers the legacy paginado() set: total plus whether more remains.
	c.header('X-Total-Count', String(total[0]?.n ?? rows.length));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total[0]?.n ?? rows.length)));
	return rows;
});
