// TYPE: Functional
// ROLE: Ownership guards.
// RESPONSIBILITY: Author or group role, viewer and visible post.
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
import { userOf } from '../../middleware/auth.ts';
import { visibleTo, type Viewer } from '../../visibility.ts';

// Propósito: autor o quien puede publicar por el grupo (GRUP-03).
// GRUP-03: la posta de grupo se edita con puedeActuarComo('publicar'); la propia, el autor.
// PRIV-01 inexistente: sin filtro extra (comentario).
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
			const { canActAs } = await import('../groups/group-membership.ts');
			const { userIsAdmin } = await import('../../middleware/auth.ts');
			const isAdmin = await userIsAdmin(me.userId).catch(() => false);
			if (await canActAs(me.userId, f.groupId, 'publicar', isAdmin)) {
				await next();
				return;
			}
		}
		throw new HTTPException(f.deleted ? 404 : 403, {
			message: f.deleted ? 'No encontrado' : 'Prohibido'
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
	const { orm } = await import('../../../db.ts');
	const { roles, users } = await import('../../../schema/auth.ts');
	const { and, eq } = await import('drizzle-orm');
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

/** Símbolo exportado `postAuthorOf`. */
export const postAuthorOf = async (id: string): Promise<string | null> => {
	const rows = await orm().select({ authorId: posts.authorId }).from(posts).where(eq(posts.id, id)).limit(1);
	return rows[0]?.authorId ?? null;
}
