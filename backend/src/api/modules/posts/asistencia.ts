// TYPE: Functional
// ROLE: Asistencia a eventos: confirmar, cancelar, listar (autor) y decidir.
// RESPONSIBILITY: Público auto-confirma; privado queda pendiente y el autor aprueba.
// La lista es PRIVADA: solo el autor la ve. Sin comentarios: la charla va por MD.
// DEFINES: ConfirmAttendanceContract, confirmAttendance, CancelAttendanceContract,
// cancelAttendance, ListAttendeesContract, listAttendees, DecideAttendanceContract,
// decideAttendance.
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { orm } from '../../../db.ts';
import { asistencias, posts } from '../../../schema/posts.ts';
import { users } from '../../../schema/auth.ts';
import { groupKey, notify } from '../social/notifications.ts';
import { blockedBetween } from '../social/blocks.ts';
import { postDetailById } from './feed-rows.ts';
import { and, eq, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';
import { inArray } from 'drizzle-orm';

/** Estados de asistencia propios por lote (sin N+1): postId → estado. */
/** Símbolo exportado `myAttendances`. */
export const myAttendances = async (
	userId: string,
	ids: string[]
): Promise<Record<string, string>> => {
	if (!ids.length) return {};
	const rows = await orm().select({ postId: asistencias.postId, estado: asistencias.estado })
		.from(asistencias)
		.where(and(eq(asistencias.userId, userId), inArray(asistencias.postId, ids)));
	const out: Record<string, string> = {};
	for (const r of rows) out[r.postId] = r.estado;
	return out;
};

/** Cuenta confirmadas+pendientes de un evento (solo para mostrar al autor). */
/** Símbolo exportado `countConfirmed`. */
export const countConfirmed = async (postId: string): Promise<{ confirmadas: number; pendientes: number }> => {
	const rows = await orm().select({ estado: asistencias.estado }).from(asistencias)
		.where(eq(asistencias.postId, postId));
	return {
		confirmadas: rows.filter((r) => r.estado === 'confirmada').length,
		pendientes: rows.filter((r) => r.estado === 'pendiente').length
	};
};

/** Destinatarios del recordatorio de un evento próximo (autor + confirmados). */
/** Símbolo exportado `upcomingEventReminders`. */
export const upcomingEventReminders = async (): Promise<{ postId: string; authorId: string; userIds: string[] }[]> => {
	const soon = await orm().select({ id: posts.id, authorId: posts.authorId }).from(posts)
		.where(and(
			eq(posts.canal, 'eventos'),
			eq(posts.resolved, false),
			eq(posts.deleted, false),
			sql`${posts.eventDate} > now()`,
			sql`${posts.eventDate} <= now() + interval '24 hours'`
		));
	const out: { postId: string; authorId: string; userIds: string[] }[] = [];
	for (const ev of soon) {
		const going = await orm().select({ userId: asistencias.userId }).from(asistencias)
			.where(and(eq(asistencias.postId, ev.id), eq(asistencias.estado, 'confirmada')));
		out.push({ postId: ev.id, authorId: ev.authorId, userIds: [...new Set([ev.authorId, ...going.map((g) => g.userId)])] });
	}
	return out;
};

const uuidParams = (extra?: Record<string, v.GenericSchema>) =>
	v.object({ id: v.pipe(v.string(), v.uuid()), ...(extra ?? {}) });

/**
 * Evento visible o motivo de ausencia: resuelto/vencido → 410 honesto,
 * canal ajeno o inexistente → 404. Nunca miente con "no encontrado" ante
 * un evento que simplemente terminó.
 */
/** Símbolo exportado `eventOrGone`. */
export const eventOrGone = async (id: string) => {
	const targetPost = await postDetailById(id);
	if (targetPost) return { post: targetPost };
	const tomb = await orm().select({
		canal: posts.canal,
		resolved: posts.resolved,
		expiresAt: posts.expiresAt,
		deleted: posts.deleted
	}).from(posts).where(eq(posts.id, id)).limit(1);
	const t = tomb[0];
	const over = !!t && (t.resolved || t.deleted || (t.expiresAt !== null && t.expiresAt <= new Date()));
	if (over) throw new HTTPException(410, { message: 'El evento ya terminó' });
	throw new HTTPException(404, { message: 'No encontrado' });
};

// ── confirmar: POST /postas/:id/asistencia ──
/**
 * Confirma o solicita asistencia (solo eventos). Público → 201 confirmada;
 * privado → 202 pendiente de aprobación. Autor no necesita asistir a lo propio.
 */
/** Símbolo exportado `ConfirmAttendanceContract`. */
export const ConfirmAttendanceContract = {
	path: '/postas/:id/asistencia',
	method: 'POST',
	summary: 'Confirm attendance to an event (public auto-confirms).',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'params', schema: uuidParams() }],
	O: v.looseObject({ estado: v.string() }),
	outcomes: {
		200: 'Ya registrada',
		201: 'Confirmada',
		202: 'Pendiente de aprobación',
	},
	examples: [
		{
			title: 'confirmar en público',
			answers: { estado: 'confirmada' },
		}
	]
} satisfies Contract;

/** Endpoint POST /postas/:id/asistencia (montar con app.route). */
/** Símbolo exportado `confirmAttendance`. */
export const confirmAttendance = defineEndpoint(ConfirmAttendanceContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const me = ctx.user.userId;
	const id = String(ctx.params['id']);
	const { post: targetPost } = await eventOrGone(id);
	if (targetPost.canal !== 'eventos') throw new HTTPException(404, { message: 'No encontrado' });
	if (targetPost.fecha_evento !== null && targetPost.fecha_evento !== undefined && new Date(String(targetPost.fecha_evento)).getTime() < Date.now())
		throw new HTTPException(410, { message: 'El evento ya terminó' });
	if (targetPost.author_id !== me && (await blockedBetween(me, targetPost.author_id)))
		throw new HTTPException(404, { message: 'No encontrado' });
	const previous = await orm().select().from(asistencias)
		.where(and(eq(asistencias.postId, id), eq(asistencias.userId, me))).limit(1);
	if (previous[0]) return { status: 200, body: { estado: previous[0].estado } };
	const isPublic = (targetPost.modo_evento ?? 'publico') === 'publico';
	const status = targetPost.author_id === me || isPublic ? 'confirmada' : 'pendiente';
	await orm().insert(asistencias).values({ postId: id, userId: me, estado: status });
	if (targetPost.author_id !== me) {
		try {
			await notify({
				destinatario: targetPost.author_id,
				type: 'adhesion',
				actor: me,
				objectType: 'posta',
				objectId: id,
				agrupaKey: groupKey('asistencia', id)
			});
		} catch {
			// La asistencia ya quedó; una campana perdida no la deshace.
		}
	}
	return { status: isPublic || targetPost.author_id === me ? 201 : 202, body: { estado: status } };
});

// ── cancelar: DELETE /postas/:id/asistencia ──
/**
 * Cancela la asistencia propia (idempotente, siempre 204).
 */
/** Símbolo exportado `CancelAttendanceContract`. */
export const CancelAttendanceContract = {
	path: '/postas/:id/asistencia',
	method: 'DELETE',
	summary: 'Cancel own event attendance.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: uuidParams() }],
	outcomes: { 204: 'Cancelada' },
	examples: [{ title: 'cancelar', answers: null }]
} satisfies Contract;

/** Endpoint DELETE /postas/:id/asistencia (montar con app.route). */
/** Símbolo exportado `cancelAttendance`. */
export const cancelAttendance = defineEndpoint(CancelAttendanceContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await orm().delete(asistencias).where(
		and(eq(asistencias.postId, String(ctx.params['id'])), eq(asistencias.userId, ctx.user.userId)));
	return { status: 204 };
});

// ── listar: GET /postas/:id/asistentes (solo autor) ──
/**
 * Lista privada de asistentes: solo el autor del evento la ve (403 resto).
 */
/** Símbolo exportado `ListAttendeesContract`. */
export const ListAttendeesContract = {
	path: '/postas/:id/asistentes',
	method: 'GET',
	summary: 'List event attendees (author only).',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: uuidParams() }],
	O: v.looseObject({ asistentes: v.array(v.looseObject({})) }),
	outcomes: {
		200: 'Lista',
		403: 'Solo el autor',
	},
	examples: [{ title: 'lista', answers: { asistentes: [] } }]
} satisfies Contract;

/** Endpoint GET /postas/:id/asistentes (montar con app.route). */
/** Símbolo exportado `listAttendees`. */
export const listAttendees = defineEndpoint(ListAttendeesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { post: targetPost } = await eventOrGone(String(ctx.params['id']));
	if (targetPost.canal !== 'eventos') throw new HTTPException(404, { message: 'No encontrado' });
	if (targetPost.author_id !== ctx.user.userId) throw new HTTPException(403, { message: 'Solo el autor ve la lista' });
	const rows = await orm().select({
		user_id: asistencias.userId,
		username: users.username,
		estado: asistencias.estado,
		creado_en: asistencias.createdAt
	}).from(asistencias)
		.innerJoin(users, eq(users.id, asistencias.userId))
		.where(eq(asistencias.postId, String(ctx.params['id'])));
	return { status: 200, body: { asistentes: rows } };
});

// ── decidir: PATCH /postas/:id/asistentes/:userId ──
/**
 * Aprueba o rechaza una solicitud pendiente (solo autor, solo privados).
 */
/** Símbolo exportado `DecideAttendanceContract`. */
export const DecideAttendanceContract = {
	path: '/postas/:id/asistentes/:userId',
	method: 'PATCH',
	summary: 'Approve or reject an attendance request (author only).',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [
		{ from: 'params', schema: uuidParams({ userId: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: v.object({ estado: v.picklist(['confirmada', 'rechazada']) }) }
	],
	O: v.looseObject({ estado: v.string() }),
	outcomes: {
		200: 'Decidida',
		403: 'Solo el autor',
	},
	examples: [
		{
			title: 'aprobar',
			sends: { estado: 'confirmada' },
			answers: { estado: 'confirmada' },
		}
	]
} satisfies Contract;

/** Endpoint PATCH /postas/:id/asistentes/:userId (montar con app.route). */
/** Símbolo exportado `decideAttendance`. */
export const decideAttendance = defineEndpoint(DecideAttendanceContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { post: targetPost } = await eventOrGone(String(ctx.params['id']));
	if (targetPost.canal !== 'eventos') throw new HTTPException(404, { message: 'No encontrado' });
	if (targetPost.author_id !== ctx.user.userId) throw new HTTPException(403, { message: 'Solo el autor decide' });
	const status = String(ctx.body['estado']);
	await orm().update(asistencias).set({ estado: status }).where(
		and(
			eq(asistencias.postId, String(ctx.params['id'])),
			eq(asistencias.userId, String(ctx.params['userId'])),
			eq(asistencias.estado, 'pendiente')
		));
	return { status: 200, body: { estado: status } };
});
