// TYPE: Functional
// ROLE: Bloqueo y silencio: usuarios y contenidos que no se quieren ver.
// RESPONSIBILITY: Bloquear/desbloquear, silenciar y listas de bloqueados y silenciados.
// DEFINES: ver marcadores por bloque.
import { UsernameSchema } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { posts } from '../../../schema/posts.ts';
import { conversationState, conversations, links } from '../../../schema/social.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { resolveUser } from './network.ts';
import { and, eq, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── blocks.ts:  Bloqueo, silencio y predicados. ──
/**
 * Predicado único de bloqueo: true si hay vínculo bloqueo en cualquier sentido.
 * @param a Un extremo.
 * @param b Otro extremo.
 * @returns True si hay bloqueo entre ambos.
 */
/** Símbolo exportado `blockedBetween`. */
export const blockedBetween = async (a: string, b: string): Promise<boolean> => {
	if (a === b) return false;
	const todas = await orm()
		.select({ originId: links.originId, destinationId: links.destinationId })
		.from(links)
		.where(and(eq(links.type, 'bloqueo'), or(eq(links.originId, a), eq(links.destinationId, a))))
		.limit(1000);
	for (const r of todas) {
		if ((r.originId === a && r.destinationId === b) || (r.originId === b && r.destinationId === a)) return true;
	}
	return false;
}

// Ids silenciados por el visor (para filtrar feed/avisos propios).
/**
 * Ids silenciados por el usuario (para filtrar feed y avisos).
 * @param userId Visor.
 * @returns Conjunto de ids silenciados.
 */
/** Símbolo exportado `mutedIds`. */
export const mutedIds = async (userId: string): Promise<Set<string>> => {
	const rows = await orm()
		.select({ destinationId: links.destinationId })
		.from(links)
		.where(and(eq(links.originId, userId), eq(links.type, 'silencio')));
	return new Set(rows.map((f) => f.destinationId));
}

/**
 * Nombres silenciados por el usuario (lista propia).
 * @param userId Visor.
 * @returns Filas con username.
 */
/** Símbolo exportado `mutedUsernames`. */
export const mutedUsernames = async (userId: string): Promise<Array<{ username: string }>> => {
	const rows = await orm()
		.select({ username: users.username })
		.from(links)
		.innerJoin(users, eq(users.id, links.destinationId))
		.where(and(eq(links.originId, userId), eq(links.type, 'silencio')));
	return rows;
}

// Ids bloqueados por el visor (para listas propias y filtrado).
/**
 * Nombres bloqueados por el usuario (lista propia).
 * @param userId Visor.
 * @returns Filas con username.
 */
/** Símbolo exportado `blockedUsernames`. */
export const blockedUsernames = async (userId: string): Promise<Array<{ username: string }>> => {
	const rows = await orm()
		.select({ username: users.username })
		.from(links)
		.innerJoin(users, eq(users.id, links.destinationId))
		.where(and(eq(links.originId, userId), eq(links.type, 'bloqueo')));
	return rows;
}

// Autores bloqueados en cualquier sentido (para excluir sus posts del visor).
/**
 * Ids bloqueados en cualquier sentido (para excluir sus posts del visor).
 * @param userId Visor.
 * @returns Conjunto de ids bloqueados.
 */
/** Símbolo exportado `blockedWith`. */
export const blockedWith = async (userId: string): Promise<Set<string>> => {
	const rows = await orm()
		.select({ originId: links.originId, destinationId: links.destinationId })
		.from(links)
		.where(and(eq(links.type, 'bloqueo'), or(eq(links.originId, userId), eq(links.destinationId, userId))))
		.limit(5000);
	const out = new Set<string>();
	for (const r of rows) out.add(r.originId === userId ? r.destinationId : r.originId);
	return out;
}


// Bloquear: borra sigue+cercano en ambos sentidos e inserta bloqueo. Idempotente, sin notify.
/**
 * Bloquea al destino (borra sigue+cercano en ambos sentidos; idempotente, sin aviso).
 * @param originId Quien bloquea.
 * @param username Destino por nombre.
 * @throws HTTPException 400 si es uno mismo; 404 si no existe.
 */
/** Símbolo exportado `block`. */
export const block = async (originId: string, username: string): Promise<void> => {
	const targetId = (await resolveUser(username)).id;
	if (targetId === originId) throw new HTTPException(400, { message: 'Datos inválidos: no podés bloquearte a vos mismo' });
	await orm().delete(links).where(
		and(or(and(eq(links.originId, originId), eq(links.destinationId, targetId)), and(eq(links.originId, targetId), eq(links.destinationId, originId))), or(eq(links.type, 'sigue'), eq(links.type, 'cercano')))
	);
	await orm().insert(links).values({ originId: originId, destinationId: targetId, type: 'bloqueo', status: 'aceptado' }).onConflictDoNothing();
}

/**
 * Desbloquea al destino (borra el vínculo bloqueo).
 * @param originId Quien desbloquea.
 * @param username Destino por nombre.
 * @throws HTTPException 404 si no existe.
 */
/** Símbolo exportado `unblock`. */
export const unblock = async (originId: string, username: string): Promise<void> => {
	const rows = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().delete(links).where(and(eq(links.originId, originId), eq(links.destinationId, rows[0].id), eq(links.type, 'bloqueo')));
	// El bloqueo desde mensajes oculta el chat; al desbloquear se restaura.
	const convs = await orm().select({ id: conversations.id }).from(conversations).where(
		or(and(eq(conversations.aId, originId), eq(conversations.bId, rows[0].id)), and(eq(conversations.aId, rows[0].id), eq(conversations.bId, originId)))
	).limit(1);
	if (convs[0]) await orm().update(conversationState).set({ hidden: false }).where(and(eq(conversationState.conversationId, convs[0].id), eq(conversationState.userId, originId)));
}

/**
 * Silencia al destino (idempotente, sin aviso).
 * @param originId Quien silencia.
 * @param username Destino por nombre.
 * @throws HTTPException 400 si es uno mismo; 404 si no existe.
 */
/** Símbolo exportado `mute`. */
export const mute = async (originId: string, username: string): Promise<void> => {
	const targetId = (await resolveUser(username)).id;
	if (targetId === originId) throw new HTTPException(400, { message: 'Datos inválidos: no podés silenciarte a vos mismo' });
	await orm().insert(links).values({ originId: originId, destinationId: targetId, type: 'silencio', status: 'aceptado' }).onConflictDoNothing();
}

/**
 * Quita el silencio al destino.
 * @param originId Quien quita el silencio.
 * @param username Destino por nombre.
 * @throws HTTPException 404 si no existe.
 */
/** Símbolo exportado `unmute`. */
export const unmute = async (originId: string, username: string): Promise<void> => {
	const rows = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	await orm().delete(links).where(and(eq(links.originId, originId), eq(links.destinationId, rows[0].id), eq(links.type, 'silencio')));
}

// ── block-user.ts:  Endpoint POST /usuarios/:username/bloquear (block). ──
/**
 * The contract removes all doubt: session write, answers 200 blocked.
 */
export const BlockUserContract = {
	path: '/usuarios/:username/bloquear',
	method: 'POST',
	summary: 'Block a user.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'Bloqueado' },
	examples: [{ title: 'bloquea', answers: { estado: 'bloqueado' } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /usuarios/:username/bloquear.
 * Mount it with `app.route('/', blockUser)`.
 */
export const blockUser = defineEndpoint(BlockUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await block(ctx.user.userId, String(ctx.params['username']));
	return { estado: 'bloqueado' };
});

// ── unblock-user.ts:  Endpoint DELETE /usuarios/:username/bloquear (unblock). ──
/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const UnblockUserContract = {
	path: '/usuarios/:username/bloquear',
	method: 'DELETE',
	summary: 'Unblock a user.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	outcomes: { 204: 'Desbloqueado' },
	examples: [{ title: 'desbloquea', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /usuarios/:username/bloquear.
 * Mount it with `app.route('/', unblockUser)`.
 */
export const unblockUser = defineEndpoint(UnblockUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await unblock(ctx.user.userId, String(ctx.params['username']));
	return { status: 204 };
});

// ── list-blocked.ts:  Endpoint GET /cuenta/bloqueados (own blocked list). ──
/**
 * The contract removes all doubt: own session read, full list, no paging.
 */
export const ListBlockedContract = {
	path: '/cuenta/bloqueados',
	method: 'GET',
	summary: 'List the users I blocked.',
	tags: ['social'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'bloqueados', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/bloqueados.
 * Mount it with `app.route('/', listBlocked)`.
 */
export const listBlocked = defineEndpoint(ListBlockedContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return blockedUsernames(ctx.user.userId);
});

// ── mute-user.ts:  Endpoint POST /usuarios/:username/silenciar (mute). ──
/**
 * The contract removes all doubt: session write, answers 200 muted.
 */
export const MuteUserContract = {
	path: '/usuarios/:username/silenciar',
	method: 'POST',
	summary: 'Mute a user.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'Silenciado' },
	examples: [{ title: 'silencia', answers: { estado: 'silenciado' } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /usuarios/:username/silenciar.
 * Mount it with `app.route('/', muteUser)`.
 */
export const muteUser = defineEndpoint(MuteUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await mute(ctx.user.userId, String(ctx.params['username']));
	return { estado: 'silenciado' };
});

// ── unmute-user.ts:  Endpoint DELETE /usuarios/:username/silenciar (unmute). ──
/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const UnmuteUserContract = {
	path: '/usuarios/:username/silenciar',
	method: 'DELETE',
	summary: 'Unmute a user.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	outcomes: { 204: 'Desilenciado' },
	examples: [{ title: 'desilencia', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /usuarios/:username/silenciar.
 * Mount it with `app.route('/', unmuteUser)`.
 */
export const unmuteUser = defineEndpoint(UnmuteUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await unmute(ctx.user.userId, String(ctx.params['username']));
	return { status: 204 };
});

// ── list-muted.ts:  Endpoint GET /cuenta/silenciados (own muted list). ──
/**
 * The contract removes all doubt: own session read, full list, no paging.
 */
export const ListMutedContract = {
	path: '/cuenta/silenciados',
	method: 'GET',
	summary: 'List the users I muted.',
	tags: ['social'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'silenciados', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/silenciados.
 * Mount it with `app.route('/', listMuted)`.
 */
export const listMuted = defineEndpoint(ListMutedContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return mutedUsernames(ctx.user.userId);
});
