// TYPE: Functional
// ROLE: Avisos dentro de la app: bandeja, conteo y marcado leído.
// RESPONSIBILITY: Bandeja de avisos, conteo y marcado leído.
// DEFINES: ver marcadores por bloque.
import { publish } from '../../../api/modules/events/index.ts';
import { orm } from '../../../db.ts';
import { env } from '../../../env.ts';
import { users } from '../../../schema/auth.ts';
import { posts } from '../../../schema/posts.ts';
import { notifications } from '../../../schema/social.ts';
import { Contract, OffsetPage } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { canSee } from '../../visibility.ts';
import { fetchSettings } from '../auth/settings.ts';
import { postDetailById } from '../posts/feed-rows.ts';
import { blockedBetween, mutedIds } from './blocks.ts';
import { and, count, desc, eq, isNull, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── notifications-svc.ts:  Avisos agrupados, no-leídos y listado. ──
/**
 * Tipos de notificación soportados por la app.
 */
export const NOTIFICATION_TYPES = [
	'seguidor_nuevo',
	'solicitud_seguimiento',
	'solicitud_aceptada',
	'adhesion',
	'mensaje_posta',
	'mensaje_directo',
	'resuelta',
	'invitacion_grupo',
	'solicitud_grupo',
	'moderacion',
	'pareja',
	'amistad',
	'mejor',
	'datos_listos',
	'evento_manana',
	'verificacion'
] as const;

/**
 * Tipo de notificación (un valor de NOTIFICATION_TYPES).
 */
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/**
 * Entrada para crear una notificación (destinatario, tipo, actor y objeto opcional).
 */
export type NotifyInput = {
	destinatario: string;
	type: NotificationType;
	actor?: string | null;
	objectType?: string | null;
	objectId?: string | null;
	agrupaKey?: string | null;
}

/** Prefijos cerrados de agrupación (H2: el formato `prefijo:id…` vive acá, no en 11 plantillas). */
export type GroupPrefix =
	| 'seg' | 'sol' | 'amistad' | 'mejor' | 'pareja' | 'acep'
	| 'dm' | 'moderacion' | 'invitacion' | 'solicitud'
	| 'adhesion' | 'msg' | 'resuelta' | 'evento' | 'trato';

/** Clave de agrupación con formato fijo: prefijo + ids unidos por `:` (H2). */
export const groupKey = (prefijo: GroupPrefix | (string & {}), ...partes: string[]): string =>
	`${prefijo}:${partes.join(':')}`;

/**
 * Crea una notificación si corresponde (respeta bloqueo, silencio, visibilidad y ajustes).
 * @param inp Destinatario, tipo, actor y objeto/agrupación.
 * @returns Id creado o existente por agrupa_key; null si se omite.
 */
/** Símbolo exportado `notify`. */
export const notify = async (inp: NotifyInput): Promise<{ id: string } | null> => {
	// No uno mismo.
	if (inp.actor && inp.actor === inp.destinatario) return null;
	// Bloqueados/silenciados en cualquier sentido no reciben ni provocan.
	if (inp.actor) {
		if (await blockedBetween(inp.destinatario, inp.actor)) return null;
		const sil = await mutedIds(inp.destinatario);
		if (sil.has(inp.actor)) return null;
	}
	// PRIV-01: no avisar sobre posts que el destinatario no puede ver.
	if (inp.objectType === 'posta' && inp.objectId) {
		try {
			const r = await postDetailById(inp.objectId);
			if (!r) return null;
			const ok = await canSee(inp.destinatario, {
				authorId: (r as unknown as Record<string, string>).author_id,
				visibilidad: ((r as unknown as Record<string, string>).visibilidad as string) ?? 'publica',
				grupoId: ((r as unknown as Record<string, string>).grupo_id as string) ?? null,
				autorVisibilidad: ((r as unknown as Record<string, string>).autor_visibilidad as string) ?? 'publico',
				grupoVisibilidad: ((r as unknown as Record<string, string>).grupo_visibilidad as string) ?? 'publico',
				postId: inp.objectId
			});
			if (!ok) return null;
		} catch { return null; }
	}
	// PRIV-02: respeta la preferencia de avisos del destinatario (false = no avisar).
	try {
		const aj = await fetchSettings(inp.destinatario);
		if (aj.avisos[inp.type as keyof typeof aj.avisos] === false) return null;
	} catch { /* defaults = avisar */ }
	const key = inp.agrupaKey ?? null;
	// Agrupación: si hay un aviso sin leer con la misma clave, no se duplica
	// (se deja el existente; el contador ya lo refleja).
	if (key) {
		const prev = await orm()
			.select({ id: notifications.id })
			.from(notifications)
			.where(
				and(
					eq(notifications.userId, inp.destinatario),
					eq(notifications.groupKey, key),
					isNull(notifications.readAt)
				)
			)
			.limit(1);
		if (prev[0]) return { id: prev[0].id };
	}
	const ins = await orm()
		.insert(notifications)
		.values({
			userId: inp.destinatario,
			type: inp.type,
			actorId: inp.actor ?? null,
			objectType: inp.objectType ?? null,
			objectId: inp.objectId ?? null,
			groupKey: key
		})
		.returning({ id: notifications.id });
	const row = ins[0];
	// INFRA-04: tiempo real best-effort (nunca rompe el aviso).
	try {
		await publish(inp.destinatario, { type: 'aviso', datos: { aviso_id: row?.id ?? null, tipo: inp.type, actor: inp.actor ?? null, objeto_tipo: inp.objectType ?? null, objeto_id: inp.objectId ?? null } });
	} catch { /* el aviso ya quedó */ }
	return row ? { id: row.id } : null;
}

/**
 * Cuenta las notificaciones sin leer del usuario.
 * @param userId Dueño de las notificaciones.
 * @returns Cantidad de no leídas.
 */
/** Símbolo exportado `countUnread`. */
export const countUnread = async (userId: string): Promise<number> => {
	const r = await orm()
		.select({ n: count() })
		.from(notifications)
		.where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
	return Number(r[0]?.n ?? 0);
}

/**
 * Trae la página de notificaciones propias (más nuevas primero).
 * @param userId Dueño.
 * @param limit Cuántas traer.
 * @param offset Desde dónde.
 * @returns Filas con id, tipo, actor, objeto, leída y fecha.
 */
/** Símbolo exportado `fetchNotifications`. */
export const fetchNotifications = async (userId: string, limit: number, offset: number) => {
	return orm()
		.select({
			id: notifications.id,
			tipo: notifications.type,
			actor_id: notifications.actorId,
			actor: users.username,
			objeto_tipo: notifications.objectType,
			objeto_id: notifications.objectId,
			leida: notifications.readAt,
			created_at: notifications.createdAt
		})
		.from(notifications)
		.leftJoin(users, eq(users.id, notifications.actorId))
		.where(eq(notifications.userId, userId))
		.orderBy(desc(notifications.createdAt))
		.limit(limit)
		.offset(offset);
}

// ── list-notifications.ts:  Endpoint GET /notifications (own notification page). ──
/**
 * The contract removes all doubt: own session read, offset page from the
 * feed caps (def 20, max 50), answers the row array with
 * X-Total-Count/X-Has-More headers like the legacy paged().
 */
/** Símbolo exportado `ListNotificationsContract`. */
export const ListNotificationsContract = {
	path: '/notificaciones',
	method: 'GET',
	summary: 'List my notifications.',
	tags: ['social'],
	guards: [requireSession],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [],
	examples: [{ title: 'avisos', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /notifications.
 * Mount it with `app.route('/', listNotifications)`.
 */
export const listNotifications = defineEndpoint(ListNotificationsContract, async (ctx, c) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const me = ctx.user.userId;
	const rows = await fetchNotifications(me, page.limit, page.offset);
	// Conteo propio para el total: la bandeja ajena nunca se cuenta acá.
	const t = await orm().select({ n: count() }).from(notifications).where(eq(notifications.userId, me));
	const total = Number(t[0]?.n ?? rows.length);
	// Mismos headers que el paginado() viejo: total más si queda más.
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < total));
	return rows;
});

// ── get-unread-count.ts:  Endpoint GET /notifications/contador (unread count). ──
/**
 * The contract removes all doubt: own session read, answers the unread count.
 */
export const GetUnreadCountContract = {
	path: '/notificaciones/contador',
	method: 'GET',
	summary: 'Count my unread notifications.',
	tags: ['social'],
	guards: [requireSession],
	I: [],
	examples: [{ title: 'contador', answers: { sin_leer: 0 } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /notifications/contador.
 * Mount it with `app.route('/', getUnreadCount)`.
 */
export const getUnreadCount = defineEndpoint(GetUnreadCountContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return { sin_leer: await countUnread(ctx.user.userId) };
});

// ── mark-notification-read.ts:  Endpoint PATCH /notifications/:id (mark one read). ──
const ReadParams = v.object({ id: v.pipe(v.string(), v.uuid()) });

/**
 * The contract removes all doubt: session write, someone else's row is 404.
 */
export const MarkNotificationReadContract = {
	path: '/notificaciones/:id',
	method: 'PATCH',
	summary: 'Mark one notification as read.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: ReadParams },
		{ from: 'body', schema: v.object({ leida: v.literal(true, 'solo se puede marcar leída') }) }
	],
	outcomes: { 200: 'Leída' },
	examples: [{ title: 'lee una', answers: { ok: true } }]
} satisfies Contract;


/**
 * Shared mark: stamps the row only when it belongs to the caller.
 * The endpoint only declares the door; drizzle owns the stamp.
 */
export const runMarkRead = async (userId: string, id: string): Promise<{ ok: boolean }> => {
	const r = await orm().update(notifications).set({ readAt: sql`now()` }).where(and(eq(notifications.id, id), eq(notifications.userId, userId))).returning({ id: notifications.id });
	// Ajena o inexistente: 404 sin oráculo, igual que la ruta vieja.
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { ok: true };
};

/**
 * Ready Hono app answering PATCH /notifications/:id.
 * Mount it with `app.route('/', markNotificationRead)`.
 */
export const markNotificationRead = defineEndpoint(MarkNotificationReadContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runMarkRead(ctx.user.userId, String(ctx.params['id']));
});

// ── mark-all-read.ts:  Endpoint POST /notifications/leer-todas (bulk op, excepción R20). ──
/**
 * The contract removes all doubt: session write, stamps every unread own row.
 */
export const MarkAllReadContract = {
	path: '/notificaciones/leer-todas',
	method: 'POST',
	summary: 'Mark all my notifications as read (bulk op, no natural resource).',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [],
	outcomes: { 200: 'Leídas' },
	examples: [{ title: 'lee todas', answers: { ok: true } }]
} satisfies Contract;


/**
 * Shared mark: stamps every unread own row, nothing else.
 * The endpoint only declares the door; drizzle owns the stamp.
 */
export const runMarkAllRead = async (userId: string): Promise<{ ok: boolean }> => {
	await orm().update(notifications).set({ readAt: sql`now()` }).where(and(eq(notifications.userId, userId), sql`${notifications.readAt} IS NULL`));
	return { ok: true };
};

/**
 * Ready Hono app answering POST /notifications/leer-todas.
 * Mount it with `app.route('/', markAllRead)`.
 */
export const markAllRead = defineEndpoint(MarkAllReadContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runMarkAllRead(ctx.user.userId);
});
