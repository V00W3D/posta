// TYPE: Functional
// ROLE: Vínculos y red: seguir, fans, íntimos y descubrimiento.
// RESPONSIBILITY: Seguir/dejar, solicitudes, íntimos, vínculo precoz y cuentas sugeridas.
// DEFINES: ver marcadores por bloque.
import { UsernameSchema } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { postMessages, posts } from '../../../schema/posts.ts';
import { links, messageReactions, postInteractions } from '../../../schema/social.ts';
import { Contract, OffsetPage } from '../../contract.ts';
import { enforceOrigin, optionalUser, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { hasTie } from '../../visibility.ts';
import { fetchSettings } from '../auth/settings.ts';
import { blockedBetween } from './blocks.ts';
import { countNetwork, listNetwork } from './network.ts';
import { groupKey, notify } from './notifications.ts';
import { resolveUser } from './network.ts';
import { and, count, eq, gt, inArray, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── ties.ts:  Seguir y cercano con reglas SOC-02. ──
/**
 * Crea el vínculo sigue/cercano (cuenta privada → pendiente + aviso; cercana exige seguir previo).
 * @param originId Quien sigue.
 * @param username Destino por nombre.
 * @param type Tipo de vínculo.
 * @returns Estado (sigue|pendiente) y flag cercano.
 * @throws HTTPException 400 si es uno mismo o falta seguir previo; 404 si hay bloqueo o no existe.
 */
/** Símbolo exportado `vincular`. */
export const vincular = async (originId: string, username: string, type: 'sigue' | 'cercano'): Promise<{ estado: string; cercano: boolean }> => {
	const target = await resolveUser(username);
	if (target.id === originId) throw new HTTPException(400, { message: 'Datos inválidos: no podés seguirte a vos mismo' });
	if (await blockedBetween(originId, target.id)) throw new HTTPException(404, { message: 'No encontrado' });
	if (type === 'cercano') {
		const previo = await orm()
			.select({ id: links.id })
			.from(links)
			.where(and(eq(links.originId, originId), eq(links.destinationId, target.id), eq(links.type, 'sigue')))
			.limit(1);
		if (!previo[0]) throw new HTTPException(400, { message: 'Datos inválidos: seguí a la cuenta antes de marcarla como cercana' });
		await orm().insert(links).values({ originId: originId, destinationId: target.id, type, status: 'aceptado' }).onConflictDoNothing();
		return { estado: 'sigue', cercano: true };
	}
	await orm().insert(links).values({ originId: originId, destinationId: target.id, type: 'sigue', status: 'aceptado' }).onConflictDoNothing();
	const aj = await fetchSettings(target.id);
	if (aj.cuenta_privada) {
		await orm()
			.insert(links)
			.values({ originId: originId, destinationId: target.id, type: 'sigue', status: 'pendiente' })
			.onConflictDoUpdate({ target: [links.originId, links.destinationId, links.type], set: { status: 'pendiente' } });
		try {
			await notify({ destinatario: target.id, type: 'solicitud_seguimiento', actor: originId, agrupaKey: groupKey('sol', target.id, originId) });
		} catch { /* el vínculo ya quedó */ }
		return { estado: 'pendiente', cercano: false };
	}
	return { estado: 'sigue', cercano: await hasTie(originId, target.id, 'cercano') };
}

/**
 * Borra el vínculo sigue/cercano (dejar de seguir también cae el cercano).
 * @param originId Quien se desvincula.
 * @param username Destino por nombre.
 * @param type Qué vínculo borrar.
 * @throws HTTPException 404 si el destino no existe.
 */
/** Símbolo exportado `desvincular`. */
export const desvincular = async (originId: string, username: string, type: 'sigue' | 'cercano'): Promise<void> => {
	const rows = await orm()
		.select({ id: users.id })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username})`)
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	if (type === 'sigue') {
		await orm().delete(links).where(and(eq(links.originId, originId), eq(links.destinationId, rows[0].id), eq(links.type, 'sigue')));
		// Al dejar de seguir se cae el cercano (lista de confianza solo sobre seguidos).
		await orm().delete(links).where(and(eq(links.originId, originId), eq(links.destinationId, rows[0].id), eq(links.type, 'cercano')));
		return;
	}
	await orm().delete(links).where(and(eq(links.originId, originId), eq(links.destinationId, rows[0].id), eq(links.type, 'cercano')));
}



// Estado visible: sigue|pendiente|ninguno + flag cercano. Sin sesión o con
// cuenta borrada → ninguno (baja oculta vínculos, sin borrar hasta la purga).
/**
 * Estado visible del vínculo (sigue|pendiente|ninguno + cercano); sin sesión → ninguno.
 * @param originId Visor o null.
 * @param username Perfil objetivo.
 * @returns Estado y flag cercano.
 * @throws HTTPException 404 si el objetivo no existe o está dado de baja.
 */

// ── bonds-svc.ts:  Admiración unilateral y lazos bilaterales estrictos. ──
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

// ── bond.ts:  Endpoints POST + DELETE /usuarios/:username/{amistad,mejor,pareja}. ──
const BondParams = v.object({ username: UsernameSchema });

const KINDS: Array<{ kind: BondKind; asked: string }> = [
	{ kind: 'amistad', asked: 'pendiente' },
	{ kind: 'mejor', asked: 'pendiente' },
	{ kind: 'pareja', asked: 'pendiente' }
];

/**
 * Contract factory: session write with follow quota, answers 200 with the tie.
 * @param kind Bond kind (amistad, mejor or pareja).
 * @returns POST contract for that bond.
 */
/** Símbolo exportado `bondAskContract`. */
export const bondAskContract = (kind: BondKind): Contract => ({
	path: `/usuarios/:username/${kind}`,
	method: 'POST',
	summary: `Ask a user for ${kind} (mutual handshake).`,
	tags: ['social'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'params', schema: BondParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'pedido', answers: { [kind]: 'pendiente' } }]
});

/**
 * Contract factory: session write, deletes both directions, answers 200.
 * @param kind Bond kind (amistad, mejor or pareja).
 * @returns DELETE contract for that bond.
 */
/** Símbolo exportado `bondDropContract`. */
export const bondDropContract = (kind: BondKind): Contract => ({
	path: `/usuarios/:username/${kind}`,
	method: 'DELETE',
	summary: `Break ${kind} (both directions).`,
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: BondParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'ruptura', answers: { [kind]: 'nada' } }]
});

/**
 * Ready Hono apps answering POST /usuarios/:username/{amistad,mejor,pareja}.
 * Mount each with `app.route('/', app)`.
 */
/** Símbolo exportado `askBondApp`. */
export const askBondApp = (kind: BondKind) =>
	defineEndpoint(bondAskContract(kind), async (ctx) => {
		// Session guard ran before: without a caller this line never executes.
		if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		return requestBond(kind, ctx.user.userId, String(ctx.params['username']));
	});

/**
 * Ready Hono apps answering DELETE /usuarios/:username/{amistad,mejor,pareja}.
 * Mount each with `app.route('/', app)`.
 */
/** Símbolo exportado `dropBondApp`. */
export const dropBondApp = (kind: BondKind) =>
	defineEndpoint(bondDropContract(kind), async (ctx) => {
		// Session guard ran before: without a caller this line never executes.
		if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		return dropBond(kind, ctx.user.userId, String(ctx.params['username']));
	});

/** Bond kinds served (kept in sync with KINDS above). */
export const BOND_APPS = KINDS.map(({ kind }) => ({
	ask: { contract: bondAskContract(kind), app: askBondApp(kind) },
	drop: { contract: bondDropContract(kind), app: dropBondApp(kind) }
}));

// ── follow-user.ts:  Endpoint POST /usuarios/:username/seguir (follow request). ──
const FollowParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write with follow quota,
 * idempotent (already following answers 200, new follow 201).
 */
export const FollowUserContract = {
	path: '/usuarios/:username/seguir',
	method: 'POST',
	summary: 'Follow a user (or request it when private).',
	tags: ['social'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'params', schema: FollowParams }],
	O: v.unknown(),
	outcomes: {
		200: 'Ya lo seguía',
		201: 'Seguido',
	},
	examples: [{ title: 'sigue', answers: { estado: 'sigue' } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /usuarios/:username/seguir.
 * Mount it with `app.route('/', followUser)`.
 */
export const followUser = defineEndpoint(FollowUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const username = String(ctx.params['username']);
	const antes = await followState(ctx.user.userId, username);
	const r = await vincular(ctx.user.userId, username, 'sigue');
	if (r.estado === 'sigue' && antes.estado !== 'sigue') {
		try {
			// El aviso es secundario: el vínculo ya quedó aunque esto falle.
			const f = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
			if (f[0]) await notify({ destinatario: f[0].id, type: 'seguidor_nuevo', actor: ctx.user.userId, agrupaKey: groupKey('seg', f[0].id) });
		} catch { /* el vínculo ya quedó; el aviso es secundario */ }
	}
	const code = antes.estado === 'sigue' || (r.estado === 'pendiente' && antes.estado === 'pendiente') ? 200 : 201;
	// Misma forma que GET vinculo: el frontend lee estado+lazo sin adivinar.
	return { status: code, body: await followState(ctx.user.userId, username) };
});

// ── unfollow-user.ts:  Endpoint DELETE /usuarios/:username/seguir (unfollow). ──
/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const UnfollowUserContract = {
	path: '/usuarios/:username/seguir',
	method: 'DELETE',
	summary: 'Unfollow a user.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	outcomes: { 204: 'Dejado de seguir' },
	examples: [{ title: 'deja', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /usuarios/:username/seguir.
 * Mount it with `app.route('/', unfollowUser)`.
 */
export const unfollowUser = defineEndpoint(UnfollowUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await desvincular(ctx.user.userId, String(ctx.params['username']), 'sigue');
	return { status: 204 };
});

// ── follow-requests.ts:  Solicitudes de seguimiento pendientes. ──
/**
 * Solicitudes de seguimiento pendientes recibidas por el usuario.
 * @param userId Destino de las solicitudes.
 * @returns Filas con username de quien pide.
 */
/** Símbolo exportado `fetchReceivedRequests`. */
export const fetchReceivedRequests = async (userId: string): Promise<Array<{ username: string }>> => {
	const rows = await orm()
		.select({ username: users.username })
		.from(links)
		.innerJoin(users, eq(users.id, links.originId))
		.where(and(eq(links.destinationId, userId), eq(links.type, 'sigue'), eq(links.status, 'pendiente'), eq(users.deleted, false)));
	return rows;
}

// Acepta una solicitud pendiente (solo el destino): pendiente → aceptado + avisa.
/**
 * Acepta una solicitud de seguimiento pendiente y avisa al solicitante.
 * @param ownerId Dueño que acepta.
 * @param username Solicitante por nombre.
 * @throws HTTPException 404 si no hay pendiente.
 */
/** Símbolo exportado `acceptFollowRequest`. */
export const acceptFollowRequest = async (ownerId: string, username: string): Promise<void> => {
	const target = await resolveUser(username);
	const r = await orm()
		.update(links)
		.set({ status: 'aceptado' })
		.where(and(eq(links.originId, target.id), eq(links.destinationId, ownerId), eq(links.type, 'sigue'), eq(links.status, 'pendiente')))
		.returning({ id: links.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
	try {
		await notify({ destinatario: target.id, type: 'solicitud_aceptada', actor: ownerId, agrupaKey: groupKey('acep', target.id) });
	} catch { /* el vínculo ya quedó */ }
}

// Rechaza una solicitud pendiente (solo el destino): la borra.
/**
 * Rechaza una solicitud de seguimiento pendiente (la borra).
 * @param ownerId Dueño que rechaza.
 * @param username Solicitante por nombre.
 * @throws HTTPException 404 si no hay pendiente.
 */
/** Símbolo exportado `rejectFollowRequest`. */
export const rejectFollowRequest = async (ownerId: string, username: string): Promise<void> => {
	const target = await resolveUser(username);
	const r = await orm()
		.delete(links)
		.where(and(eq(links.originId, target.id), eq(links.destinationId, ownerId), eq(links.type, 'sigue'), eq(links.status, 'pendiente')))
		.returning({ id: links.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
}

// ── list-requests.ts:  Endpoints GET /solicitudes + GET /me/solicitudes (own pending requests). ──
/**
 * The contract removes all doubt: own session read, accepted state
 * plus the pending usernames.
 */
export const ListRequestsContract = {
	path: '/solicitudes',
	method: 'GET',
	summary: 'List my pending follow requests.',
	tags: ['social'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'solicitudes', answers: { estado: 'aceptado', pendientes: [] } }]
} satisfies Contract;


/**
 * Shared read: accepted state plus the pending usernames.
 * The endpoint only declares the door; the service owns the list.
 */
export const runListRequests = async (userId: string): Promise<{ estado: string; pendientes: unknown }> => ({
	estado: 'aceptado',
	pendientes: await fetchReceivedRequests(userId)
});

/**
 * Ready Hono app answering GET /solicitudes.
 * Mount it with `app.route('/', listRequests)`.
 */
export const listRequests = defineEndpoint(ListRequestsContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runListRequests(ctx.user.userId);
});

// ── accept-request.ts:  Endpoints POST /solicitudes/:username/aceptar + POST /me/solicitudes/:username/aceptar. ──
const AcceptParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write, answers 200 sigue.
 */
export const AcceptRequestContract = {
	path: '/solicitudes/:username/aceptar',
	method: 'POST',
	summary: 'Accept a pending follow request.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: AcceptParams }],
	O: v.unknown(),
	outcomes: { 200: 'Aceptada' },
	examples: [{ title: 'acepta', answers: { estado: 'sigue' } }]
} satisfies Contract;


/**
 * Ready Hono app answering POST /solicitudes/:username/aceptar.
 * Mount it with `app.route('/', acceptRequest)`.
 */
export const acceptRequest = defineEndpoint(AcceptRequestContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await acceptFollowRequest(ctx.user.userId, String(ctx.params['username']));
	return { estado: 'sigue' };
});

// ── reject-request.ts:  Endpoints POST /solicitudes/:username/rechazar + POST /me/solicitudes/:username/rechazar. ──
const RejectParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const RejectRequestContract = {
	path: '/solicitudes/:username/rechazar',
	method: 'POST',
	summary: 'Reject a pending follow request.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: RejectParams }],
	outcomes: { 204: 'Rechazada' },
	examples: [{ title: 'rechaza', answers: null }]
} satisfies Contract;


/**
 * Ready Hono app answering POST /solicitudes/:username/rechazar.
 * Mount it with `app.route('/', rejectRequest)`.
 */
export const rejectRequest = defineEndpoint(RejectRequestContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await rejectFollowRequest(ctx.user.userId, String(ctx.params['username']));
	return { status: 204 };
});

// ── list-followers.ts:  Endpoint GET /usuarios/:username/seguidores (followers page). ──
/**
 * The contract removes all doubt: public read, offset page from the
 * feed caps (def 20, max 50), answers the row array with
 * X-Total-Count/X-Has-More headers like the legacy paged().
 */
/** Símbolo exportado `ListFollowersContract`. */
export const ListFollowersContract = {
	path: '/usuarios/:username/seguidores',
	method: 'GET',
	summary: 'List the followers of a user.',
	tags: ['social'],
	guards: [],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'seguidores', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/seguidores.
 * Mount it with `app.route('/', listFollowers)`.
 */
export const listFollowers = defineEndpoint(ListFollowersContract, async (ctx, c) => {
	// Lectura pública: sin sesión el servicio aplica la vista neutra.
	const page = ctx.page as OffsetPage;
	let visor: string | null = null;
	try {
		visor = (await optionalUser(c))?.userId ?? null;
	} catch {
		visor = null;
	}
	const rows = await listNetwork(String(ctx.params['username']), 'seguidores', visor, page.limit, page.offset);
	const cont = await countNetwork(String(ctx.params['username']), visor);
	// Mismos headers que el paginado() viejo: total más si queda más.
	c.header('X-Total-Count', String(cont.seguidores));
	c.header('X-Has-More', String(page.offset + page.limit < Number(cont.seguidores)));
	return rows;
});

// ── list-following.ts:  Endpoint GET /usuarios/:username/seguidos (following page). ──
/**
 * The contract removes all doubt: public read, offset page from the
 * feed caps (def 20, max 50), answers the row array with
 * X-Total-Count/X-Has-More headers like the legacy paged().
 */
/** Símbolo exportado `ListFollowingContract`. */
export const ListFollowingContract = {
	path: '/usuarios/:username/seguidos',
	method: 'GET',
	summary: 'List the users someone follows.',
	tags: ['social'],
	guards: [],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'seguidos', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/seguidos.
 * Mount it with `app.route('/', listFollowing)`.
 */
export const listFollowing = defineEndpoint(ListFollowingContract, async (ctx, c) => {
	// Lectura pública: sin sesión el servicio aplica la vista neutra.
	const page = ctx.page as OffsetPage;
	let visor: string | null = null;
	try {
		visor = (await optionalUser(c))?.userId ?? null;
	} catch {
		visor = null;
	}
	const rows = await listNetwork(String(ctx.params['username']), 'seguidos', visor, page.limit, page.offset);
	const cont = await countNetwork(String(ctx.params['username']), visor);
	// Mismos headers que el paginado() viejo: total más si queda más.
	c.header('X-Total-Count', String(cont.seguidos));
	c.header('X-Has-More', String(page.offset + page.limit < Number(cont.seguidos)));
	return rows;
});

// ── get-tie.ts:  Endpoint GET /usuarios/:username/vinculo (tie state). ──
/**
 * The contract removes all doubt: public read, with session it carries
 * the own state, without it the neutral one.
 */
export const GetTieContract = {
	path: '/usuarios/:username/vinculo',
	method: 'GET',
	summary: 'Read the tie state with a user.',
	tags: ['social'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ username: UsernameSchema }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'estado', answers: { estado: 'nada' } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/vinculo.
 * Mount it with `app.route('/', getTie)`.
 */
export const getTie = defineEndpoint(GetTieContract, async (ctx, c) => {
	// Lectura pública: sin sesión se responde el estado neutro.
	let origen: string | null = null;
	try {
		origen = (await optionalUser(c))?.userId ?? null;
	} catch {
		origen = null;
	}
	return followState(origen, String(ctx.params['username']));
});

// ── add-close.ts:  Endpoints POST /usuarios/:username/cercano + PUT /me/cercanos/:username. ──
const CloseParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write with follow quota,
 * answers 200 with the tie state.
 */
export const AddCloseContract = {
	path: '/usuarios/:username/cercano',
	method: 'POST',
	summary: 'Mark a user as close.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'params', schema: CloseParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'cercano', answers: { cercano: true } }]
} satisfies Contract;


/**
 * Ready Hono app answering POST /usuarios/:username/cercano.
 * Mount it with `app.route('/', addClose)`.
 */
export const addClose = defineEndpoint(AddCloseContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return vincular(ctx.user.userId, String(ctx.params['username']), 'cercano');
});

// ── remove-close.ts:  Endpoints DELETE /usuarios/:username/cercano + DELETE /me/cercanos/:username. ──
const UncloseParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const RemoveCloseContract = {
	path: '/usuarios/:username/cercano',
	method: 'DELETE',
	summary: 'Unmark a user as close.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: UncloseParams }],
	outcomes: { 204: 'Desmarcado' },
	examples: [{ title: 'quita', answers: null }]
} satisfies Contract;


/**
 * Ready Hono app answering DELETE /usuarios/:username/cercano.
 * Mount it with `app.route('/', removeClose)`.
 */
export const removeClose = defineEndpoint(RemoveCloseContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await desvincular(ctx.user.userId, String(ctx.params['username']), 'cercano');
	return { status: 204 };
});
