// TYPE: Functional
// ROLE: Reacciones y visibilidad de mensajes.
// RESPONSIBILITY: Rol, visibilidad y reacciones por mensaje.
// MAIN OPERATION: reactMessage, countsMessage, mineMessage.

import { and, eq, sql } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { messageReactions } from '../../../schema/social.ts';
import { postMessages } from '../../../schema/posts.ts';
import { roles, users } from '../../../schema/auth.ts';

/** Dice si el usuario tiene el rol dado. */
export const hasRole = async (userId: string, role: string): Promise<boolean> => {
	const rows = await orm()
		.select({ name: roles.name })
		.from(users)
		.innerJoin(roles, eq(roles.id, users.roleId))
		.where(eq(users.id, userId));
	return rows.some((r) => r.name === role);
}

/** Mensaje visible (no borrado) por id. */
export const messageVisible = async (id: string) => {
	const rows = await orm()
		.select({ id: postMessages.id, contextType: postMessages.contextType, contextId: postMessages.contextId, authorId: postMessages.authorId })
		.from(postMessages)
		.where(and(eq(postMessages.id, id), eq(postMessages.deleted, false)));
	return rows[0] ?? null;
};

/** Agrega reacción a un mensaje (idempotente: true si se creó). */
export const reactMessage = async (userId: string, messageId: string, emoji: string): Promise<boolean> => {
	try {
		const { touchMessagePost } = await import('./post-judge.ts');
		await touchMessagePost(messageId);
	} catch { /* el juicio no rompe la reacción */ }
	try {
		await orm().insert(messageReactions).values({ messageId: messageId, userId, emoji });
		return true;
	} catch {
		return false;
	}
};

/** Quita reacción a un mensaje (idempotente). */
export const unreactMessage = async (userId: string, messageId: string, emoji: string): Promise<void> => {
	try {
		const { touchMessagePost } = await import('./post-judge.ts');
		await touchMessagePost(messageId);
	} catch { /* el juicio no rompe la reacción */ }
	await orm()
		.delete(messageReactions)
		.where(
			and(
				eq(messageReactions.messageId, messageId),
				eq(messageReactions.userId, userId),
				eq(messageReactions.emoji, emoji)
			)
		);
};

/** Conteos de reacciones de un mensaje. */
export const countsMessage = async (messageId: string): Promise<Record<string, number>> => {
	const rows = await orm()
		.select({ emoji: messageReactions.emoji, total: sql<string>`COUNT(*)`.as('total') })
		.from(messageReactions)
		.where(eq(messageReactions.messageId, messageId))
		.groupBy(messageReactions.emoji);
	const out: Record<string, number> = {};
	for (const r of rows) out[r.emoji] = Number(r.total);
	return out;
};

/** Emojis propios en un mensaje. */
export const mineMessage = async (userId: string, messageId: string): Promise<string[]> => {
	const rows = await orm()
		.select({ emoji: messageReactions.emoji })
		.from(messageReactions)
		.where(and(eq(messageReactions.messageId, messageId), eq(messageReactions.userId, userId)));
	return rows.map((r) => r.emoji);
};

// ---- visto realista solo para el autor (POST-16) ----

// Decisión documentada: el +1 anónimo de posta_vistas (POST-02) sigue como
// conteo público; el QUIÉN vive acá como interacción fija `visto`, única por
// (posta, usuario) e idempotente vía interact(). Sin migración: la tabla ya
// contempla tipos libres desde FUND-08. El autor nunca se registra a sí mismo.

/**
 * Tipo de interacción para el visto del autor (POST-16).
 */
