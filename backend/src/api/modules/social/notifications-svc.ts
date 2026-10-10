// TYPE: Functional
// ROLE: Avisos agrupados, no-leídos y listado.
// RESPONSIBILITY: Avisos agrupados, no-leídos y listado.
// MAIN OPERATION: NOTIFICATION_TYPES, NotificationType, NotifyInput, notify

import { and, count, desc, eq, isNull } from "drizzle-orm";
import { orm } from "../../../db.ts";
import { notifications } from '../../../schema/social.ts';
import { users } from '../../../schema/auth.ts';
import { posts } from '../../../schema/posts.ts';
import { blockedBetween, mutedIds } from './blocks.ts';
import { postDetailById } from '../posts/feed-rows.ts';
import { canSee } from '../../visibility.ts';
import { fetchSettings } from '../auth/settings.ts';
import { publish } from '../../../api/modules/events/index.ts';
import { deliverPush } from './push.ts';

// Propósito: avisar una sola vez por evento y juntar los parecidos en la
// misma agrupa_clave. Si falla, el aviso no existe (el evento igual pasó).
// PRIV-02 NO existe: sin user_ajustes → se respeta solo si la tabla existe
// (comentario, no rama). MOD-02 NO existe: tipo moderacion se omite emitir.
// INFRA-02 NO existe: retención 90d la hará un job (pendiente).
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
	'datos_listos'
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
	| 'adhesion' | 'msg' | 'resuelta';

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
	// PUSH-01: push al navegador best-effort (nunca rompe el aviso).
	try {
		await deliverPush(inp.destinatario, inp.type);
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
