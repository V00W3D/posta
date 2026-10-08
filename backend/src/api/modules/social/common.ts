// TYPE: Functional
// ROLE: Lógica compartida de social (vínculos, avisos, directos y reglas de cuerpo).
// RESPONSIBILITY: Operaciones que usan los endpoints de social y otros módulos (seguir, avisar, conversar).
// MAIN OPERATION: vincular/followState/blockedBetween + notify + directos + validateBody/editWithDeadline/deleteOwn.

import { and, asc, count, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { MESSAGE_LIMITS } from "../../../contracts/index.ts";
import { orm } from "../../../db.ts";
import { conversations, conversationState, conversationReads, notifications, postMessages, posts, postInteractions, messageReactions, users, links } from "../../../schema.ts";
import { chatSignals, companionTouch } from "./laya.ts";

// Propósito: una sola regla de cuerpo/edición/borrado para los tres contextos;
// cambia el contexto, no la lógica. Si falla, nada se guarda.
/**
 * Valida el cuerpo de un mensaje (trim + largo permitido).
 * @param raw Texto crudo recibido.
 * @returns Cuerpo normalizado listo para guardar.
 * @throws HTTPException 400 si el largo no cumple el límite.
 */
/** Símbolo exportado `validateBody`. */
export const validateBody = (raw: string): string => {
	const cuerpo = raw.trim();
	if (!cuerpo || [...cuerpo].length < MESSAGE_LIMITS.cuerpo.min || [...cuerpo].length > MESSAGE_LIMITS.cuerpo.max)
		throw new HTTPException(400, { message: `Datos inválidos: el cuerpo mide ${MESSAGE_LIMITS.cuerpo.min} a ${MESSAGE_LIMITS.cuerpo.max} caracteres` });
	return cuerpo;
}

/**
 * Edita un mensaje propio dentro del plazo de 15 minutos (admin salta plazo y autoría).
 * @param mensajeId Id del mensaje.
 * @param userId Autor que edita (o admin con op.admin).
 * @param cuerpoRaw Nuevo texto crudo.
 * @param op Contexto esperado, código para ajeno y flags admin/físico.
 * @returns Fila actualizada (id, cuerpo, editado_at, created_at).
 * @throws HTTPException 400 fuera de plazo, 403/404 si no corresponde.
 */
/** Símbolo exportado `editWithDeadline`. */
export const editWithDeadline = async (
	mensajeId: string,
	userId: string,
	cuerpoRaw: string,
	op: { contexto?: 'posta' | 'directo' | 'grupo'; contextoId?: string; ajeno?: 403 | 404; admin?: boolean } = {}
): Promise<Record<string, unknown>> => {
	const cuerpo = validateBody(cuerpoRaw);
	const f = await orm().select().from(postMessages).where(eq(postMessages.id, mensajeId)).limit(1);
	const m = f[0];
	const codigo = op.ajeno ?? 404;
	if (!m || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contexto && m.contextType !== op.contexto) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contextoId && m.contextId !== op.contextoId) throw new HTTPException(404, { message: 'No encontrado' });
	// Moderación (admin): edita ajeno sin plazo; el resto respeta autoría y 15 minutos.
	if (m.authorId !== userId && !op.admin) throw new HTTPException(codigo, { message: codigo === 404 ? 'No encontrado' : 'Prohibido' });
	if (!op.admin && Date.now() - new Date(m.createdAt).getTime() > 15 * 60 * 1000)
		throw new HTTPException(400, { message: 'Datos inválidos: fuera del plazo de edición (15 minutos)' });
	const upd = await orm()
		.update(postMessages)
		.set({ body: cuerpo, editedAt: sql`now()` })
		.where(eq(postMessages.id, mensajeId))
		.returning({ id: postMessages.id, cuerpo: postMessages.body, editado_at: postMessages.editedAt, created_at: postMessages.createdAt });
	return upd[0] as Record<string, unknown>;
}

/**
 * Borra un mensaje propio (lógico por defecto; físico con op.fisico, admin borra ajeno).
 * @param mensajeId Id del mensaje.
 * @param userId Quien borra.
 * @param op Contexto esperado, código para ajeno y flags admin/físico.
 * @throws HTTPException 403/404 si no corresponde.
 */
/** Símbolo exportado `deleteOwn`. */
export const deleteOwn = async (
	mensajeId: string,
	userId: string,
	op: { contexto?: 'posta' | 'directo' | 'grupo'; contextoId?: string; ajeno?: 403 | 404; fisico?: boolean; admin?: boolean } = {}
): Promise<void> => {
	const f = await orm().select().from(postMessages).where(eq(postMessages.id, mensajeId)).limit(1);
	const m = f[0];
	const codigo = op.ajeno ?? 404;
	if (!m || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contexto && m.contextType !== op.contexto) throw new HTTPException(404, { message: 'No encontrado' });
	if (op.contextoId && m.contextId !== op.contextoId) throw new HTTPException(404, { message: 'No encontrado' });
	// Moderación (admin): borra ajeno; el resto solo lo propio.
	if (m.authorId !== userId && !op.admin) throw new HTTPException(codigo, { message: codigo === 404 ? 'No encontrado' : 'Prohibido' });
	if (op.fisico)
		await orm().delete(postMessages).where(eq(postMessages.id, mensajeId));
	else
		await orm().update(postMessages).set({ deletedAt: sql`now()`, deleted: true }).where(eq(postMessages.id, mensajeId));
}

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
			const { postDetailById } = await import('../posts/common.ts');
			const { canSee } = await import('../../visibility.ts');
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
	const { fetchSettings } = await import('../auth/settings.ts');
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
		const { publish } = await import('../../../api/modules/events/index.ts');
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
			objeto_tipo: notifications.objectType,
			objeto_id: notifications.objectId,
			leida: notifications.readAt,
			created_at: notifications.createdAt
		})
		.from(notifications)
		.where(eq(notifications.userId, userId))
		.orderBy(desc(notifications.createdAt))
		.limit(limit)
		.offset(offset);
}

// Propósito: seguir y marcar cercano con las mismas reglas; cercano exige
// seguir previo y no notifica. Si falla, el vínculo no existe.
// SOC-02: cuenta privada (ajustes.cuenta_privada) → estado pendiente +
// aceptar/rechazar + aviso solicitud_seguimiento; pública → sigue + aviso
// seguidor_nuevo. Predicado único blockedBetween + block/mute (sin notify).

const targetByUsername = async (username: string): Promise<{ id: string; deleted: boolean }> => {
	const rows = await orm()
		.select({ id: users.id, deleted: users.deleted })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username})`)
		.limit(1);
	const row = rows[0];
	// Baja oculta vínculos: cuenta borrada o inexistente se ve igual (404).
	if (!row || row.deleted) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: row.id, deleted: row.deleted };
}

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
	const target = await targetByUsername(username);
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
	const { fetchSettings } = await import('../auth/settings.ts');
	const aj = await fetchSettings(target.id);
	if (aj.cuenta_privada) {
		await orm()
			.insert(links)
			.values({ originId: originId, destinationId: target.id, type: 'sigue', status: 'pendiente' })
			.onConflictDoUpdate({ target: [links.originId, links.destinationId, links.type], set: { status: 'pendiente' } });
		try {
			await notify({ destinatario: target.id, type: 'solicitud_seguimiento', actor: originId, agrupaKey: `sol:${target.id}:${originId}` });
		} catch { /* el vínculo ya quedó */ }
		return { estado: 'pendiente', cercano: false };
	}
	return { estado: 'sigue', cercano: await isClose(originId, target.id) };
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

const isClose = async (originId: string, destinationId: string): Promise<boolean> => {
	const rows = await orm()
		.select({ id: links.id })
		.from(links)
		.where(and(eq(links.originId, originId), eq(links.destinationId, destinationId), eq(links.type, 'cercano')))
		.limit(1);
	return Boolean(rows[0]);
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
	const target = await targetByUsername(username);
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
			await notify({ destinatario: target.id, type: bond, actor: originId, agrupaKey: `${bond}:${target.id}:${originId}` });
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
	const target = await targetByUsername(username);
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

// Predicado único de bloqueo (SOC-02): true si hay vínculo bloqueo en
// cualquier sentido entre a y b. Lo usan perfil/posts/adherir/mensajes/
// invitar/seguir/buscar/mapa; nadie reescribe la comparación.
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

const liveIdByUsername = async (username: string): Promise<string> => {
	const target = await targetByUsername(username);
	return target.id;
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
	const targetId = await liveIdByUsername(username);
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
}

/**
 * Silencia al destino (idempotente, sin aviso).
 * @param originId Quien silencia.
 * @param username Destino por nombre.
 * @throws HTTPException 400 si es uno mismo; 404 si no existe.
 */
/** Símbolo exportado `mute`. */
export const mute = async (originId: string, username: string): Promise<void> => {
	const targetId = await liveIdByUsername(username);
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

// SOC-03: listas y contadores. Propósito: exponer la red sigue/seguidos con
// una sola consulta agrupada para contar y paginado para listar. Si falla la
// privacidad, responde 404 sin oráculo. Sin PRIV-02 todo vínculo es aceptado.
// Entrada: username objetivo + visor opcional + limit/offset. Salida: perfiles
// públicos de cada renglón (reusa perfilPublicoDe) o conteos {seguidores, seguidos}.
const objetivoVivo = async (username: string): Promise<{ id: string; username: string; visibilidad: string }> => {
	const rows = await orm()
		.select({ id: users.id, username: users.username, visibilidad: users.visibility })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: rows[0].id, username: rows[0].username, visibilidad: rows[0].visibilidad ?? 'publico' };
}

// La red privada solo la ve quien la sigue (PRIV-01): dueño siempre, perfil
// privado nadie más, seguidores solo seguidores. Bloqueo en cualquier sentido → 404.
const redVisiblePara = async (viewerId: string | null, objetivo: { id: string; visibilidad: string }): Promise<void> => {
	if (viewerId && viewerId !== objetivo.id) {
		if (await blockedBetween(viewerId, objetivo.id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	if (viewerId === objetivo.id) return;
	const { profileVisibleTo } = await import('../../visibility.ts');
	if (!(await profileVisibleTo(viewerId, { id: objetivo.id, visibilidad: objetivo.visibilidad })))
		throw new HTTPException(404, { message: 'No encontrado' });
}

/**
 * Cuenta seguidores y seguidos visibles para el visor (excluye bloqueados y respeta privacidad).
 * @param username Objetivo.
 * @param viewerId Visor o null.
 * @returns Conteos {seguidores, seguidos}.
 * @throws HTTPException 404 si no visible.
 */
/** Símbolo exportado `countNetwork`. */
export const countNetwork = async (username: string, viewerId: string | null = null): Promise<{ seguidores: number; seguidos: number }> => {
	const obj = await objetivoVivo(username);
	await redVisiblePara(viewerId, obj);
	const excluidos = viewerId ? await blockedWith(viewerId) : new Set<string>();
	const excl = [...excluidos];
	// Un solo round-trip: dos conteos agrupados sobre sigue/aceptado con el otro
	// extremo vivo (deleted=false) y fuera de bloqueados del visor.
	const base = [eq(links.type, 'sigue'), eq(links.status, 'aceptado'), eq(users.deleted, false)] as const;
	const condSeguidores = excl.length > 0
		? and(...base, eq(links.destinationId, obj.id), eq(users.id, links.originId), sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`)
		: and(...base, eq(links.destinationId, obj.id), eq(users.id, links.originId));
	const condSeguidos = excl.length > 0
		? and(...base, eq(links.originId, obj.id), eq(users.id, links.destinationId), sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`)
		: and(...base, eq(links.originId, obj.id), eq(users.id, links.destinationId));
	const rows = await orm()
		.select({ seguidores: sql<number>`count(*) filter (where ${links.destinationId} = ${obj.id})`, seguidos: sql<number>`count(*) filter (where ${links.originId} = ${obj.id})` })
		.from(links)
		.innerJoin(users, sql`${users.id} = case when ${links.destinationId} = ${obj.id} then ${links.originId} else ${links.destinationId} end`)
		.where(or(condSeguidores, condSeguidos))
		.limit(1);
	const f = rows[0];
	return { seguidores: Number(f?.seguidores ?? 0), seguidos: Number(f?.seguidos ?? 0) };
}

/**
 * Lista un lado de la red (seguidores|seguidos) con paginado y filtros de privacidad/bloqueo.
 * @param username Objetivo.
 * @param lado Qué lado listar.
 * @param viewerId Visor o null.
 * @param limit Cuántos traer.
 * @param offset Desde dónde.
 * @returns Perfiles públicos de cada renglón.
 * @throws HTTPException 404 si no visible.
 */
/** Símbolo exportado `listNetwork`. */
export const listNetwork = async (
	username: string,
	lado: 'seguidores' | 'seguidos',
	viewerId: string | null,
	limit: number,
	offset: number
): Promise<Array<{ username: string; foto_url: string | null; bio: string | null; tipo_cuenta: string }>> => {
	const obj = await objetivoVivo(username);
	await redVisiblePara(viewerId, obj);
	const excluidos = viewerId ? await blockedWith(viewerId) : new Set<string>();
	const excl = [...excluidos];
	const col = lado === 'seguidores' ? links.originId : links.destinationId;
	const fija = lado === 'seguidores' ? links.destinationId : links.originId;
	// Filtro en SQL (bajas + bloqueados) antes de paginar: total y página coherentes, orden estable.
	const conds = [eq(links.type, 'sigue'), eq(links.status, 'aceptado'), eq(fija, obj.id), eq(users.id, col), eq(users.deleted, false)];
	if (excl.length > 0) conds.push(sql`${users.id} NOT IN (${sql.join(excl.map((e) => sql`${e}`), sql`, `)})`);
	const rows = await orm()
		.select({ username: users.username, photoUrl: users.photoUrl, bio: users.bio, accountType: users.accountType })
		.from(links)
		.innerJoin(users, eq(users.id, col))
		.where(and(...conds))
		.orderBy(users.username)
		.limit(limit)
		.offset(offset);
	const out = rows.map((f) => ({ username: f.username, foto_url: f.photoUrl, bio: f.bio, tipo_cuenta: f.accountType }));
	return out;
}

// Solicitudes recibidas pendientes (cuenta privada: quien pide seguir espera aprobación).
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
	const target = await targetByUsername(username);
	const r = await orm()
		.update(links)
		.set({ status: 'aceptado' })
		.where(and(eq(links.originId, target.id), eq(links.destinationId, ownerId), eq(links.type, 'sigue'), eq(links.status, 'pendiente')))
		.returning({ id: links.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
	try {
		await notify({ destinatario: target.id, type: 'solicitud_aceptada', actor: ownerId, agrupaKey: `acep:${target.id}` });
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
	const target = await targetByUsername(username);
	const r = await orm()
		.delete(links)
		.where(and(eq(links.originId, target.id), eq(links.destinationId, ownerId), eq(links.type, 'sigue'), eq(links.status, 'pendiente')))
		.returning({ id: links.id });
	if (!r[0]) throw new HTTPException(404, { message: 'No encontrado' });
}

// Propósito: un solo lugar para directos; comparte tabla mensajes con posta
// (contexto_tipo directo, contexto_id = conversacion.id). Si falla, nada se guarda.
// Cadena: POST /mensajes/directos/:username → valida → guarda → notifica → lector lee.

// Par ordenado: el menor primero (respeta CHECK a_id < b_id).
const par = (a: string, b: string): [string, string] => {
	return a < b ? [a, b] : [b, a];
}

const idVivoPorUsername = async (username: string): Promise<{ id: string }> => {
	const rows = await orm()
		.select({ id: users.id })
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return { id: rows[0].id };
}

// PRIV-02 + SOC-02: ¿puede `origen` escribirle a `destino`? Bloqueo en cualquier
// sentido o mensajes_de=nadie → no. seguidos → solo si destino sigue a origen
// (aceptado). Mismo 403 genérico sin decir la causa.
/**
 * Dice si el origen puede escribirle un directo al destino (bloqueo y ajuste mensajes_de).
 * @param originId Quien escribe.
 * @param destinationId Destino.
 * @returns True si puede escribir.
 */
/** Símbolo exportado `canWrite`. */
export const canWrite = async (originId: string, destinationId: string): Promise<boolean> => {
	if (originId === destinationId) return false;
	if (await blockedBetween(originId, destinationId)) return false;
	const { fetchSettings } = await import('../auth/settings.ts');
	const aj = await fetchSettings(destinationId);
	if (aj.mensajes_de === 'nadie') return false;
	if (aj.mensajes_de === 'seguidos') {
		const { links } = await import('../../../schema.ts');
		const f = await orm()
			.select({ id: links.id })
			.from(links)
			.where(
				and(
					eq(links.originId, destinationId),
					eq(links.destinationId, originId),
					eq(links.type, 'sigue'),
					eq(links.status, 'aceptado')
				)
			)
			.limit(1);
		if (!f[0]) return false;
	}
	return true;
}

const conversacionDe = async (a: string, b: string): Promise<{ id: string } | null> => {
	const [x, y] = par(a, b);
	const f = await orm()
		.select({ id: conversations.id })
		.from(conversations)
		.where(and(eq(conversations.aId, x), eq(conversations.bId, y)))
		.limit(1);
	return f[0] ?? null;
}

const conversacionOCrear = async (a: string, b: string): Promise<{ id: string }> => {
	const [x, y] = par(a, b);
	const ins = await orm()
		.insert(conversations)
		.values({ aId: x, bId: y })
		.onConflictDoNothing()
		.returning({ id: conversations.id });
	if (ins[0]) return { id: ins[0].id };
	const ex = await conversacionDe(a, b);
	if (!ex) throw new HTTPException(500, { message: 'Error interno del servidor' });
	return ex;
}

// ¿pertenece el usuario a la conversación? Si no → 404 sin oráculo.
const exigirPropia = async (convId: string, userId: string): Promise<{ otroId: string }> => {
	const f = await orm().select().from(conversations).where(eq(conversations.id, convId)).limit(1);
	const c = f[0];
	if (!c || (c.aId !== userId && c.bId !== userId))
		throw new HTTPException(404, { message: 'No encontrado' });
	return { otroId: c.aId === userId ? c.bId : c.aId };
}

const validarCuerpoLocal = (raw: string): string => {
	return validateBody(raw);
}

/**
 * Envía un directo (crea la conversación si falta, marca solicitud si aplica, notifica y publica).
 * @param originId Quien envía.
 * @param username Destino por nombre.
 * @param cuerpoRaw Texto crudo.
 * @returns Id de conversación más el mensaje creado.
 * @throws HTTPException 403 si no puede escribir o la solicitud sigue pendiente; 404 si no existe.
 */
/** Símbolo exportado `sendDirectMessage`. */
export const sendDirectMessage = async (originId: string, username: string, cuerpoRaw: string) => {
	const target = await idVivoPorUsername(username);
	if (!(await canWrite(originId, target.id)))
		throw new HTTPException(403, { message: 'Esta cuenta no acepta mensajes' });
	// SOC-12: hasta aceptar, el remitente no puede escribir más de un mensaje.
	const previa = await conversacionDe(originId, target.id);
	if (previa) {
		const pf = await orm().select().from(conversations).where(eq(conversations.id, previa.id)).limit(1);
		const sol = (pf[0] as unknown as { requestedBy?: string | null } | undefined)?.requestedBy ?? null;
		if (sol === originId)
			throw new HTTPException(403, { message: 'La solicitud sigue pendiente: esperá la respuesta para seguir escribiendo' });
	}
	const cuerpo = validarCuerpoLocal(cuerpoRaw);
	const conv = await conversacionOCrear(originId, target.id);
	// Solicitud: si el destino no sigue al origen y el destino nunca respondió
	// en esta conversación, queda como solicitud hasta que responde.
	try {
		const { links } = await import('../../../schema.ts');
		const sigue = await orm()
			.select({ id: links.id })
			.from(links)
			.where(and(eq(links.originId, target.id), eq(links.destinationId, originId), eq(links.type, 'sigue'), eq(links.status, 'aceptado')))
			.limit(1);
		const fila = await orm().select().from(conversations).where(eq(conversations.id, conv.id)).limit(1);
		const c = fila[0] as unknown as { requestedBy?: string | null } | undefined;
		if (c?.requestedBy && c.requestedBy !== originId) {
			await orm().update(conversations).set({ requestedBy: null }).where(eq(conversations.id, conv.id));
		} else if (!sigue[0] && !c?.requestedBy) {
			const resp = await orm()
				.select({ id: postMessages.id })
				.from(postMessages)
				.where(and(eq(postMessages.contextType, 'directo'), eq(postMessages.contextId, conv.id), eq(postMessages.authorId, target.id), sql`${postMessages.deletedAt} IS NULL`))
				.limit(1);
			if (!resp[0]) await orm().update(conversations).set({ requestedBy: originId }).where(eq(conversations.id, conv.id));
		}
	} catch { /* la solicitud es secundaria; el mensaje ya quedó */ }
	const ins = await orm()
		.insert(postMessages)
		.values({ contextType: 'directo', contextId: conv.id, authorId: originId, body: cuerpo })
		.returning({ id: postMessages.id, cuerpo: postMessages.body, created_at: postMessages.createdAt });
	const msg = ins[0];
	if (!msg) throw new HTTPException(500, { message: 'Error interno del servidor' });
	await orm().update(conversations).set({ lastMessageAt: sql`now()` }).where(eq(conversations.id, conv.id));
	// Reaparece en la bandeja de ambos al haber actividad nueva.
	await orm()
		.insert(conversationState)
		.values([
			{ conversationId: conv.id, userId: originId, hidden: false },
			{ conversationId: conv.id, userId: target.id, hidden: false }
		])
		.onConflictDoNothing();
	try {
		await notify({
			destinatario: target.id,
			type: 'mensaje_directo',
			actor: originId,
			objectType: 'conversacion',
			objectId: conv.id,
			agrupaKey: `dm:${conv.id}`
		});
	} catch { /* el mensaje ya quedó */ }
	// INFRA-04: el aviso ya publica; el cuerpo del mensaje va directo también.
	try {
		const { publish } = await import('../../../api/modules/events/index.ts');
		await publish(target.id, { type: 'mensaje', datos: { conversacion_id: conv.id, mensaje_id: msg.id, cuerpo: msg.cuerpo } });
		// "escribiendo…" lo manda el cliente por HTTP normal (queda en el canal como tipo aparte si se usa).
	} catch { /* el mensaje ya quedó */ }
	void companionTouch(conv.id, originId, cuerpo).catch(() => {});
	return { conversacion_id: conv.id, ...(msg as Record<string, unknown>) };
}

// Bandeja propia: última actividad primero, con último mensaje y no leídos.
// Cursor por fecha: `antes` (ISO) trae conversations con actividad anterior.
/**
 * Bandeja propia con último mensaje y no leídos (cursor por fecha en `antes`).
 * @param userId Dueño.
 * @param limit Cuántas traer (máx 50).
 * @param antes ISO opcional para paginar.
 * @returns Conversaciones con interlocutor, último mensaje y flags.
 */
/** Símbolo exportado `fetchInbox`. */
export const fetchInbox = async (userId: string, limit = 20, antes?: string | null) => {
	const lim = Math.min(50, Math.max(1, limit));
	const cond = antes
		? and(
				or(eq(conversations.aId, userId), eq(conversations.bId, userId)),
				lt(conversations.lastMessageAt, new Date(antes))
			)
		: or(eq(conversations.aId, userId), eq(conversations.bId, userId));
	const convs = await orm()
		.select()
		.from(conversations)
		.where(cond as never)
		.orderBy(desc(conversations.lastMessageAt))
		.limit(lim + 1);
	const tieneMas = convs.length > lim;
	const pagina = convs.slice(0, lim);
	const estados = await orm()
		.select()
		.from(conversationState)
		.where(eq(conversationState.userId, userId));
	const estPorConv = new Map(estados.map((e) => [e.conversationId, e]));
	const lecturas = await orm()
		.select()
		.from(conversationReads)
		.where(eq(conversationReads.userId, userId));
	const leiPorConv = new Map(lecturas.map((l) => [l.conversationId, l.readUntil]));
	const items: Record<string, unknown>[] = [];
	for (const c of pagina) {
		const est = estPorConv.get(c.id);
		if (est?.hidden) continue;
		const otroId = c.aId === userId ? c.bId : c.aId;
		const ou = await orm()
			.select({ username: users.username, fotoUrl: users.photoUrl })
			.from(users)
			.where(eq(users.id, otroId))
			.limit(1);
		const ultimo = await orm()
			.select({ cuerpo: postMessages.body, created_at: postMessages.createdAt, author_id: postMessages.authorId })
			.from(postMessages)
			.where(and(eq(postMessages.contextType, 'directo'), eq(postMessages.contextId, c.id), sql`${postMessages.deletedAt} IS NULL`))
			.orderBy(desc(postMessages.createdAt), desc(postMessages.id))
			.limit(1);
		const hasta = leiPorConv.get(c.id);
		const nq = await orm()
			.select({ n: sql<string>`COUNT(*)`.as('n') })
			.from(postMessages)
			.where(
				and(
					eq(postMessages.contextType, 'directo'),
					eq(postMessages.contextId, c.id),
					sql`${postMessages.deletedAt} IS NULL`,
					sql`${postMessages.authorId} <> ${userId}`,
					hasta ? gt(postMessages.createdAt, hasta) : sql`TRUE`
				)
			);
		items.push({
			conversacion_id: c.id,
			con: ou[0] ?? null,
			ultimo_mensaje: ultimo[0] ?? null,
			no_leidos: Number(nq[0]?.n ?? 0),
			muted: est?.muted ?? false,
			solicitud: (c as unknown as { requestedBy?: string | null }).requestedBy != null,
			ultimo_mensaje_at: c.lastMessageAt
		});
	}
	return { conversaciones: items, tiene_mas: tieneMas };
}

// Chat de una conversación: cursor por fecha (`antes`), más nuevos al final.
/**
 * Chat de una conversación (cursor por fecha; abrirla la deja leída).
 * @param userId Miembro que lee.
 * @param convId Conversación.
 * @param limit Cuántos traer (máx 100).
 * @param antes ISO opcional para paginar.
 * @returns Mensajes, tiene_mas y estado de solicitud.
 * @throws HTTPException 404 si no pertenece.
 */
/** Símbolo exportado `fetchChat`. */
export const fetchChat = async (userId: string, convId: string, limit = 50, antes?: string | null) => {
	const { otroId } = await exigirPropia(convId, userId);
	const lim = Math.min(100, Math.max(1, limit));
	const cond = antes
		? and(
				eq(postMessages.contextType, 'directo'),
				eq(postMessages.contextId, convId),
				sql`${postMessages.deletedAt} IS NULL`,
				lt(postMessages.createdAt, new Date(antes))
			)
		: and(
				eq(postMessages.contextType, 'directo'),
				eq(postMessages.contextId, convId),
				sql`${postMessages.deletedAt} IS NULL`
			);
	const rows = await orm()
		.select({ id: postMessages.id, author_id: postMessages.authorId, cuerpo: postMessages.body, editado_at: postMessages.editedAt, created_at: postMessages.createdAt })
		.from(postMessages)
		.where(cond as never)
		.orderBy(asc(postMessages.createdAt), asc(postMessages.id))
		.limit(lim + 1);
	const fila = await orm().select().from(conversations).where(eq(conversations.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { requestedBy?: string | null } | undefined)?.requestedBy ?? null;
	// SOC-11 CU-SOC-11-01 postcondición: abrir el hilo deja los mensajes leídos.
	await orm()
		.insert(conversationReads)
		.values({ conversationId: convId, userId, readUntil: sql`now()` })
		.onConflictDoNothing();
	await orm()
		.update(conversationReads)
		.set({ readUntil: sql`now()` })
		.where(and(eq(conversationReads.conversationId, convId), eq(conversationReads.userId, userId)));
	const signals = await chatSignals(convId);
	return { mensajes: rows.slice(0, lim) as Record<string, unknown>[], tiene_mas: rows.length > lim, solicitud: sol != null, solicitada_por_mi: sol === userId, con: otroId, laya_on: (fila[0] as unknown as { layaOn?: boolean } | undefined)?.layaOn ?? true, laya: signals };
}

/**
 * Marca una conversación como leída hasta ahora.
 * @param userId Miembro.
 * @param convId Conversación.
 * @throws HTTPException 404 si no pertenece.
 */
/** Símbolo exportado `markRead`. */
export const markRead = async (userId: string, convId: string): Promise<void> => {
	await exigirPropia(convId, userId);
	await orm()
		.insert(conversationReads)
		.values({ conversationId: convId, userId, readUntil: sql`now()` })
		.onConflictDoNothing();
	await orm()
		.update(conversationReads)
		.set({ readUntil: sql`now()` })
		.where(and(eq(conversationReads.conversationId, convId), eq(conversationReads.userId, userId)));
}

/**
 * Edita un directo propio dentro del plazo de 15 minutos.
 * @param userId Autor.
 * @param mensajeId Mensaje directo.
 * @param cuerpoRaw Nuevo texto.
 * @returns Fila actualizada.
 * @throws HTTPException 404 si no existe o no pertenece; 400 fuera de plazo.
 */
/** Símbolo exportado `editDirectMessage`. */
export const editDirectMessage = async (userId: string, mensajeId: string, cuerpoRaw: string) => {
	const f = await orm().select().from(postMessages).where(eq(postMessages.id, mensajeId)).limit(1);
	const m = f[0];
	if (!m || m.contextType !== 'directo' || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	await exigirPropia(m.contextId, userId);
	return editWithDeadline(mensajeId, userId, cuerpoRaw, { contexto: 'directo', ajeno: 404 });
}

/**
 * Borra (lógico) un directo propio.
 * @param userId Autor.
 * @param mensajeId Mensaje directo.
 * @throws HTTPException 404 si no existe o no pertenece.
 */
/** Símbolo exportado `deleteDirectMessage`. */
export const deleteDirectMessage = async (userId: string, mensajeId: string): Promise<void> => {
	const f = await orm().select().from(postMessages).where(eq(postMessages.id, mensajeId)).limit(1);
	const m = f[0];
	if (!m || m.contextType !== 'directo' || m.deletedAt) throw new HTTPException(404, { message: 'No encontrado' });
	await exigirPropia(m.contextId, userId);
	return deleteOwn(mensajeId, userId, { contexto: 'directo', ajeno: 404 });
}

// Acepta la solicitud pendiente: solo quien la recibió (solicitadaPor != me).
// Limpia solicitadaPor; el remitente puede volver a escribir.
/**
 * Acepta la solicitud de conversación pendiente (solo quien la recibió).
 * @param userId Quien acepta.
 * @param convId Conversación.
 * @throws HTTPException 404 sin pendiente; 409 si es propia.
 */
/** Símbolo exportado `acceptConversationRequest`. */
export const acceptConversationRequest = async (userId: string, convId: string): Promise<void> => {
	const { otroId } = await exigirPropia(convId, userId);
	void otroId;
	const fila = await orm().select().from(conversations).where(eq(conversations.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { requestedBy?: string | null } | undefined)?.requestedBy ?? null;
	if (!sol) throw new HTTPException(404, { message: 'No encontrado' });
	if (sol === userId) throw new HTTPException(409, { message: 'No podés aceptar tu propia solicitud' });
	await orm().update(conversations).set({ requestedBy: null }).where(eq(conversations.id, convId));
}

// Rechaza la solicitud: la descarta y la oculta de la bandeja de quien rechaza.
/**
 * Rechaza la solicitud de conversación y la oculta de la bandeja propia.
 * @param userId Quien rechaza.
 * @param convId Conversación.
 * @throws HTTPException 404 sin pendiente; 409 si es propia.
 */
/** Símbolo exportado `rejectConversationRequest`. */
export const rejectConversationRequest = async (userId: string, convId: string): Promise<void> => {
	const { otroId } = await exigirPropia(convId, userId);
	void otroId;
	const fila = await orm().select().from(conversations).where(eq(conversations.id, convId)).limit(1);
	const sol = (fila[0] as unknown as { requestedBy?: string | null } | undefined)?.requestedBy ?? null;
	if (!sol) throw new HTTPException(404, { message: 'No encontrado' });
	if (sol === userId) throw new HTTPException(409, { message: 'No podés rechazar tu propia solicitud' });
	await orm().update(conversations).set({ requestedBy: null }).where(eq(conversations.id, convId));
	await setConversationState(userId, convId, { oculta: true });
}

/**
 * Guarda el estado propio de la conversación (silenciada y/u oculta).
 * @param userId Dueño del estado.
 * @param convId Conversación.
 * @param parche Flags a aplicar.
 * @throws HTTPException 404 si no pertenece.
 */
/** Símbolo exportado `setConversationState`. */
export const setConversationState = async (userId: string, convId: string, parche: { silenciada?: boolean; oculta?: boolean; laya?: boolean }): Promise<void> => {
	await exigirPropia(convId, userId);
	if (parche.laya !== undefined)
		await orm().update(conversations).set({ layaOn: parche.laya }).where(eq(conversations.id, convId));
	await orm()
		.insert(conversationState)
		.values({ conversationId: convId, userId, muted: parche.silenciada ?? false, hidden: parche.oculta ?? false })
		.onConflictDoNothing();
	const set: Record<string, unknown> = {};
	if (parche.silenciada !== undefined) set['muted'] = parche.silenciada;
	if (parche.oculta !== undefined) set['hidden'] = parche.oculta;
	if (Object.keys(set).length)
		await orm()
			.update(conversationState)
			.set(set as never)
			.where(and(eq(conversationState.conversationId, convId), eq(conversationState.userId, userId)));
}
