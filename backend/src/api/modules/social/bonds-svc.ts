// TYPE: Functional
// ROLE: Admiración unilateral y lazos bilaterales estrictos.
// RESPONSIBILITY: Admiración unilateral y lazos bilaterales estrictos.
// MAIN OPERATION: Admiration, Bond, BondKind, BondState

import { and, count, eq, gt, inArray, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { orm } from "../../../db.ts";
import { postMessages, posts } from '../../../schema/posts.ts';
import { postInteractions, messageReactions, links } from '../../../schema/social.ts';
import { users } from '../../../schema/auth.ts';
import { notify, groupKey } from './notifications-svc.ts';
import { blockedBetween } from './blocks.ts';
import { resolveUser } from './resolve.ts';

/** Nivel de admiración unilateral (REL-01): seguidor < admirador < fanático. */
export type Admiration = 'nada' | 'seguidor' | 'admirador' | 'fanatico';
/** Lazo bilateral (REL-02): camino propio, sin seguir. */
export type Bond = 'nada' | 'amigos' | 'mejores' | 'pareja';
/** Lazo bilateral pedido (REL-02): amistad, mejores o pareja. */
export type BondKind = 'amistad' | 'mejor' | 'pareja';
/** Estado de un lazo pedido (REL-02). */
export type BondState = 'nada' | 'pendiente' | 'amigos' | 'mejores' | 'pareja';
/** Estado de pareja con handshake (REL-01). */
export type Partner = 'nada' | 'pendiente' | 'pareja';

/** Umbrales del score de admiración (interacciones de 90 días). */
const THRESHOLD_ADMIRER = 5;
const THRESHOLD_FANATIC = 20;
/** Peso fijo por interacción para la admiración (REL-03). */
const WEIGHT_POST_REACTION = 1;
/** Peso fijo por interacción para la admiración (REL-03). */
const WEIGHT_MESSAGE_REACTION = 1;
/** Peso fijo por interacción para la admiración (REL-03). */
const WEIGHT_COMMENT = 3;

/**
 * Score de admiración A→B: reacciones en postas de B + reacciones en
 * mensajes de B + mensajes de A en postas de B (ventana 90 días).
 * @param fromId Quien admira.
 * @param toId Quien recibe.
 * @returns Nivel de admiración.
 */
/** Símbolo exportado `admirationOf`. */
export const admirationOf = async (fromId: string, toId: string): Promise<Admiration> => {
	const db = orm();
	const since = sql`now() - interval '90 days'`;
	const inPosts = await db
		.select({ n: count() })
		.from(postInteractions)
		.innerJoin(posts, eq(postInteractions.postId, posts.id))
		.where(and(eq(postInteractions.userId, fromId), eq(posts.authorId, toId), sql`${postInteractions.type} like 'reaccion:%'`, gt(postInteractions.createdAt, since)));
	const inMessages = await db
		.select({ n: count() })
		.from(messageReactions)
		.innerJoin(postMessages, eq(messageReactions.messageId, postMessages.id))
		.where(and(eq(messageReactions.userId, fromId), eq(postMessages.authorId, toId), gt(messageReactions.createdAt, since)));
	const bPosts = db.select({ id: posts.id }).from(posts).where(eq(posts.authorId, toId));
	const comentarios = await db
		.select({ n: count() })
		.from(postMessages)
		.where(and(eq(postMessages.authorId, fromId), eq(postMessages.contextType, 'posta'), inArray(postMessages.contextId, bPosts), gt(postMessages.createdAt, since)));
	const score = Number(inPosts[0]?.n ?? 0) * WEIGHT_POST_REACTION + Number(inMessages[0]?.n ?? 0) * WEIGHT_MESSAGE_REACTION + Number(comentarios[0]?.n ?? 0) * WEIGHT_COMMENT;
	if (score >= THRESHOLD_FANATIC) return 'fanatico';
	if (score >= THRESHOLD_ADMIRER) return 'admirador';
	return 'seguidor';
};

/**
 * Pide un lazo bilateral (REL-02): inserta pendiente; si ya existe el pedido
 * en sentido contrario, ambos pasan a aceptado, se avisa una sola vez y se
 * borra el seguir en ambos sentidos (ya no son seguidores, son su x).
 * Mejores requiere amistad aceptada en ambos sentidos; pareja requiere
 * mejores aceptados en ambos sentidos (cadena estricta REL-03).
 * @param bond Lazo pedido (amistad, mejor o pareja).
 * @param originId Quien pide.
 * @param username Destino por nombre.
 * @returns Estado del vínculo actualizado.
 * @throws HTTPException 400 a uno mismo o sin amistad previa, 404 si no existe o hay bloqueo.
 */
/** Símbolo exportado `requestBond`. */
export const requestBond = async (bond: BondKind, originId: string, username: string) => {
	const target = await resolveUser(username);
	if (target.id === originId) throw new HTTPException(400, { message: 'Datos inválidos: no podés pedirte a vos mismo' });
	if (await blockedBetween(originId, target.id)) throw new HTTPException(404, { message: 'No encontrado' });
	if (bond === 'mejor' || bond === 'pareja') {
		const need = bond === 'mejor' ? 'amistad' : 'mejor';
		const previa = await orm()
			.select({ id: links.id })
			.from(links)
			.where(or(
				and(eq(links.originId, originId), eq(links.destinationId, target.id), eq(links.type, need), eq(links.status, 'aceptado')),
				and(eq(links.originId, target.id), eq(links.destinationId, originId), eq(links.type, need), eq(links.status, 'aceptado'))
			));
		if (previa.length < 2) throw new HTTPException(400, { message: bond === 'mejor' ? 'Datos inválidos: primero sean amigos' : 'Datos inválidos: primero sean mejores amigos' });
	}
	await orm().insert(links).values({ originId: originId, destinationId: target.id, type: bond, status: 'pendiente' }).onConflictDoNothing();
	const vuelta = await orm()
		.select({ id: links.id })
		.from(links)
		.where(and(eq(links.originId, target.id), eq(links.destinationId, originId), eq(links.type, bond)))
		.limit(1);
	if (vuelta[0]) {
		await orm().update(links).set({ status: 'aceptado' }).where(and(eq(links.originId, originId), eq(links.destinationId, target.id), eq(links.type, bond)));
		await orm().update(links).set({ status: 'aceptado' }).where(and(eq(links.originId, target.id), eq(links.destinationId, originId), eq(links.type, bond)));
		await orm().delete(links).where(and(or(and(eq(links.originId, originId), eq(links.destinationId, target.id)), and(eq(links.originId, target.id), eq(links.destinationId, originId))), eq(links.type, 'sigue')));
		try {
			await notify({ destinatario: target.id, type: bond, actor: originId, agrupaKey: groupKey(bond, target.id, originId) });
		} catch { /* el vínculo ya quedó; el aviso es secundario */ }
	}
	return followState(originId, username);
};

/**
 * Rompe un lazo bilateral (REL-02): borra el vínculo en ambos sentidos.
 * Romper la amistad arrastra mejores (sin amigos no hay mejores).
 * @param bond Lazo a romper.
 * @param originId Quien rompe.
 * @param username Destino por nombre.
 * @returns Estado del vínculo actualizado.
 * @throws HTTPException 404 si el destino no existe.
 */
/** Símbolo exportado `dropBond`. */
export const dropBond = async (bond: BondKind, originId: string, username: string) => {
	const target = await resolveUser(username);
	const kinds = bond === 'amistad' ? (['amistad', 'mejor'] as const) : ([bond] as const);
	for (const kind of kinds) {
		await orm().delete(links).where(and(eq(links.originId, originId), eq(links.destinationId, target.id), eq(links.type, kind)));
		await orm().delete(links).where(and(eq(links.originId, target.id), eq(links.destinationId, originId), eq(links.type, kind)));
	}
	return followState(originId, username);
};

/** Símbolo exportado `followState`. */
export const followState = async (
	originId: string | null,
	username: string
): Promise<{ estado: string; cercano: boolean; reves: string; admiracion: Admiration; suAdmiracion: Admiration; lazo: Bond; amistad: BondState; pidenAmistad: boolean; best: BondState; askBest: boolean; pareja: Partner; askPartner: boolean }> => {
	const rows = await orm()
		.select({ id: users.id, deleted: users.deleted })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username})`)
		.limit(1);
	const row = rows[0];
	if (!row || row.deleted) throw new HTTPException(404, { message: 'No encontrado' });
	if (!originId) return { estado: 'ninguno', cercano: false, reves: 'nada', admiracion: 'nada', suAdmiracion: 'nada', lazo: 'nada', amistad: 'nada', pidenAmistad: false, best: 'nada', askBest: false, pareja: 'nada', askPartner: false };
	const v = await orm()
		.select({ tipo: links.type, estado: links.status })
		.from(links)
		.where(and(eq(links.originId, originId), eq(links.destinationId, row.id)));
	let estado = 'ninguno';
	let cercano = false;
	let amistad: BondState = 'nada';
	let best: BondState = 'nada';
	let pareja: Partner = 'nada';
	for (const r of v) {
		if (r.tipo === 'sigue') estado = r.estado === 'pendiente' ? 'pendiente' : 'sigue';
		if (r.tipo === 'cercano') cercano = true;
		if (r.tipo === 'amistad') amistad = r.estado === 'pendiente' ? 'pendiente' : 'amigos';
		if (r.tipo === 'mejor') best = r.estado === 'pendiente' ? 'pendiente' : 'mejores';
		if (r.tipo === 'pareja') pareja = r.estado === 'pendiente' ? 'pendiente' : 'pareja';
	}
	const rev = await orm()
		.select({ tipo: links.type, estado: links.status })
		.from(links)
		.where(and(eq(links.originId, row.id), eq(links.destinationId, originId), sql`${links.type} in ('sigue','amistad','mejor','pareja')`));
	let reves = 'nada';
	let pidenAmistad = false;
	let askBest = false;
	let askPartner = false;
	for (const r of rev) {
		if (r.tipo === 'sigue') reves = r.estado === 'pendiente' ? 'pendiente' : 'sigue';
		if (r.tipo === 'amistad' && r.estado === 'pendiente') pidenAmistad = true;
		if (r.tipo === 'mejor' && r.estado === 'pendiente') askBest = true;
		if (r.tipo === 'pareja' && r.estado === 'pendiente') askPartner = true;
	}
	const lazo: Bond = pareja === 'pareja' ? 'pareja' : best === 'mejores' ? 'mejores' : amistad === 'amigos' ? 'amigos' : 'nada';
	const sinSeguidores = lazo !== 'nada';
	const admiracion = sinSeguidores || estado === 'ninguno' ? ('nada' as Admiration) : await admirationOf(originId, row.id);
	const suAdmiracion = sinSeguidores || reves === 'nada' ? ('nada' as Admiration) : await admirationOf(row.id, originId);
	return { estado, cercano, reves, admiracion, suAdmiracion, lazo, amistad, pidenAmistad, best, askBest, pareja, askPartner };
}
