// TYPE: Functional
// ROLE: Public profile: card, memoria, photo, bio, names and store.
// RESPONSIBILITY: Public card, own memoria, simple fields and store data.
// DEFINES: ver marcadores por bloque.
import { extractText, type Doc } from '../../../contracts/doc.ts';
import { ACCOUNT_LIMITS, ATTRIBUTE_LIMITS, UsernameSchema, checkBio, checkPhoto, fieldError, isFieldError } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { userAttributes, userNames, users } from '../../../schema/auth.ts';
import { chatJuicios, postVeredictos } from '../../../schema/moderation.ts';
import { posts } from '../../../schema/posts.ts';
import { conversations, userReputation } from '../../../schema/social.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, optionalUser, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { profileVisibleTo } from '../../visibility.ts';
import { fetchSettings } from '../auth/privacy.ts';
import { markMediaUsage } from '../media/files.ts';
import { blockedBetween } from '../social/blocks.ts';
import { countNetwork, listNetwork } from '../social/network.ts';
import { followState } from '../social/ties.ts';
import { field400, saveAttribute, visibleAttributesByUser } from './attributes.ts';
import { findPeople } from './explore.ts';
import { and, desc, eq, inArray, or, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── public-profile.ts:  Perfil público y reputación. ──
/** Perfil público de un usuario. */
export type PublicProfile = {
	user_id: string;
	username: string;
	nombre: string | null;
	foto_url: string | null;
	bio: string | null;
	tipo_cuenta: string;
	alta: string | null;
	email_verificado: boolean;
	telefono_verificado: boolean;
	atributos: Array<{ clave: string; valor: string }>;
	n_seguidores?: number;
	n_seguidos?: number;
	reputacion?: Array<{ rubro: string; bien: number; mal: number }>;
}

// Propósito: única fuente del perfil público (perfil y listado).
// Busca case-insensitive, excluye borradas y jamás expone
// email/teléfono/sexo/ocultos. SOC-02: blockedBetween → 404 sin oráculo.
// PRIV-01: perfil no visible → 200 con locked ({privado:true}, sin foto/bio/atributos).
/**
 * Única fuente del perfil público (perfil y listado).
 * @param username Nombre buscado (case-insensitive).
 * @param viewerId Visor o null.
 * @returns Perfil público; si no visible, versión locked con privado:true.
 * @throws HTTPException 404 si no existe, está borrado o hay bloqueo.
 */
/** Símbolo exportado `publicProfileOf`. */
export const publicProfileOf = async (username: string, viewerId: string | null = null): Promise<PublicProfile & { privado?: boolean }> => {
	const db = orm();
	const u = await db
		.select({
			id: users.id,
			username: users.username,
			photoUrl: users.photoUrl,
			bio: users.bio,
			accountType: users.accountType,
			vemail: users.vemail,
			vphone: users.vphone,
			visibilidad: users.visibility,
			createdAt: users.createdAt
		})
		.from(users)
		.where(sql`lower(${users.username}) = lower(${username}) AND ${users.deleted} = false`)
		.limit(1);
	const row = u[0];
	if (!row) throw new HTTPException(404, { message: 'No encontrado' });
	if (viewerId && viewerId !== row.id) {
		if (await blockedBetween(viewerId, row.id)) throw new HTTPException(404, { message: 'No encontrado' });
	}
	if (!(await profileVisibleTo(viewerId, { id: row.id, visibilidad: (row as unknown as Record<string, string>).visibilidad ?? 'publico' }))) {
		return {
			user_id: row.id, username: row.username, nombre: null, foto_url: null, bio: null, tipo_cuenta: row.accountType ?? 'persona',
			alta: null, email_verificado: false, telefono_verificado: false, atributos: [], privado: true,
			n_seguidores: 0, n_seguidos: 0
		};
	}
	const visibles = await visibleAttributesByUser([row.id]);
	const cont = await countNetwork(username, viewerId).catch(() => ({ seguidores: 0, seguidos: 0 }));
	const nomRows = await db.select().from(userNames).where(eq(userNames.userId, row.id));
	const first = nomRows.filter((f) => f.kind === 'first').sort((a, b) => a.position - b.position).map((f) => f.name)[0] ?? '';
	const middles = nomRows.filter((f) => f.kind === 'additional').sort((a, b) => a.position - b.position).map((f) => f.name);
	const lasts = nomRows.filter((f) => f.kind === 'last').sort((a, b) => a.position - b.position).map((f) => f.name);
	const name = [first, ...middles, ...lasts].filter(Boolean).join(' ') || null;
	return {
		user_id: row.id,
		username: row.username,
		nombre: name,
		foto_url: row.photoUrl ?? null,
		bio: row.bio ?? null,
		tipo_cuenta: row.accountType ?? 'persona',
		alta: row.createdAt ? (row.createdAt as Date).toISOString() : null,
		email_verificado: row.vemail != null,
		telefono_verificado: row.vphone != null,
		atributos: (visibles.get(row.id) ?? []).map((a) => ({ clave: a.clave, valor: a.valor })),
		n_seguidores: cont.seguidores,
		n_seguidos: cont.seguidos,
		reputacion: await reputationOf(row.id)
	};
}

/**
 * Símbolo exportado `reputationOf`. Proyección pública: conteos bien/mal
 * por rubro (la calcula refreshReputation; nadie la edita a mano).
 */
export const reputationOf = async (userId: string): Promise<Array<{ rubro: string; bien: number; mal: number }>> => {
	const settings = (await fetchSettings(userId)) as { mostrar_reputacion?: boolean };
	if (settings.mostrar_reputacion === false) return [];
	const rows = await orm()
		.select({ rubro: userReputation.rubro, bien: userReputation.bien, mal: userReputation.mal })
		.from(userReputation)
		.where(eq(userReputation.userId, userId));
	return rows;
}


// ── get-public-profile.ts:  Endpoints GET /usuarios/:username/perfil (public profile). ──
const UsernameParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: public profile (404 when blocked or missing).
 */
export const GetPublicProfileContract = {
	path: '/usuarios/:username',
	method: 'GET',
	summary: 'Read the public profile of a user (?incluir=seguidores,seguidos).',
	tags: ['world'],
	guards: [],
	I: [
		{ from: 'params', schema: UsernameParams },
		{ from: 'query', schema: v.object({ incluir: v.optional(v.string()) }) }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'perfil', answers: {} }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/perfil.
 * Mount it with `app.route('/', getPublicProfile)`.
 */
export const getPublicProfile = defineEndpoint(GetPublicProfileContract, async (ctx, c) => {
	let viewer: string | null = null;
	try { viewer = (await optionalUser(c))?.userId ?? null; } catch { viewer = null; }
	const username = String(ctx.params['username']);
	const pub = await publicProfileOf(username, viewer);
	const pide = new Set(String((ctx.query as Record<string, string | undefined>)['incluir'] ?? '').split(',').map((x) => x.trim()).filter(Boolean));
	const listas: Record<string, unknown> = {};
	if (pide.has('seguidores')) listas['seguidores'] = await listNetwork(username, 'seguidores', viewer, 20, 0);
	if (pide.has('seguidos')) listas['seguidos'] = await listNetwork(username, 'seguidos', viewer, 20, 0);
	return { ...pub, ...(Object.keys(listas).length > 0 ? { listas } : {}), ...(viewer ? { vinculo: await followState(viewer, username) } : {}) };
});

/** Usuarios visibles cuyo username contiene ?q= (directorio público). */
export const SearchUsersContract = {
	path: '/usuarios',
	method: 'GET',
	summary: 'Search users by username.',
	tags: ['world'],
	guards: [],
	I: [{ from: 'query', schema: v.object({ q: v.string() }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'personas', answers: [] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios.
 * Mount it with `app.route('/', searchUsers)`.
 */
export const searchUsers = defineEndpoint(SearchUsersContract, async (ctx) => {
	const q = ctx.query as Record<string, string | undefined>;
	return findPeople(q['q'] ?? '');
});

// ── get-memoria.ts:  Endpoint GET /cuenta/memoria (la Memoria: veredictos, tratos y reputación propios). ──
/** Contrato: memoria propia; requiere sesión; apagada = {enabled:false}. */
export const GetMemoriaContract = {
	path: '/me/memoria',
	method: 'GET',
	summary: 'Own memory: my verdicts, deals and reputation.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'apagada', answers: { enabled: false } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/memoria.
 * Mount it with `app.route('/', getMemoria)`.
 */
export const getMemoria = defineEndpoint(GetMemoriaContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const me = ctx.user.userId;
	const settings = (await fetchSettings(me)) as { mostrar_memoria?: boolean };
	if (settings.mostrar_memoria !== true) return { enabled: false };

	const veredictoRows = await orm()
		.select({
			postId: posts.id,
			doc: posts.doc,
			kind: postVeredictos.kind,
			winner: postVeredictos.winner,
			percent: postVeredictos.percent,
			votes: postVeredictos.votes
		})
		.from(posts)
		.innerJoin(postVeredictos, eq(postVeredictos.postId, posts.id))
		.where(eq(posts.authorId, me))
		.orderBy(desc(postVeredictos.updatedAt))
		.limit(20);

	const mias = await orm()
		.select({ id: conversations.id, aId: conversations.aId, bId: conversations.bId })
		.from(conversations)
		.where(or(eq(conversations.aId, me), eq(conversations.bId, me)))
		.limit(200);
	const ids = mias.map((c) => c.id);
	const juicios = ids.length === 0
		? []
		: await orm()
			.select()
			.from(chatJuicios)
			.where(and(
				eq(chatJuicios.contextType, 'directo'),
				inArray(chatJuicios.contextId, ids),
				inArray(chatJuicios.kind, ['operacion', 'alerta'])
			))
			.orderBy(desc(chatJuicios.createdAt))
			.limit(20);
	const otros = [...new Set(mias.map((c) => (c.aId === me ? c.bId : c.aId)))];
	const nombres = otros.length === 0
		? []
		: await orm().select({ id: users.id, username: users.username }).from(users).where(inArray(users.id, otros));
	const nameById = new Map(nombres.map((n) => [n.id, n.username] as const));
	const peerByConv = new Map(mias.map((c) => [c.id, c.aId === me ? c.bId : c.aId] as const));
	const tratos = juicios.map((j) => ({
		kind: j.kind,
		severity: j.severity,
		with: nameById.get(peerByConv.get(j.contextId) ?? '') ?? '?',
		text: ((j.content ?? {}) as Record<string, unknown>)['text'] ?? null,
		at: j.createdAt
	}));

	const reputacion = await orm()
		.select({ rubro: userReputation.rubro, bien: userReputation.bien, mal: userReputation.mal })
		.from(userReputation)
		.where(eq(userReputation.userId, me));

	const veredictos = veredictoRows.map((v) => ({
		...v,
		title: extractText((v.doc ?? []) as Doc).split('\n')[0]?.slice(0, 120) ?? ''
	}));
	return { enabled: true, veredictos, tratos, reputacion };
});

// ── profile-fields.ts:  Campos simples de perfil (foto, bio) con upsert. ──
/**
 * Definición de campo simple de perfil (columna, claves de body/respuesta y validador).
 */
export type FieldDef = { column: 'photoUrl' | 'bio'; bodyKey: string; respKey: string; check: (raw: unknown) => string | null };

/** Shared upsert: creates or updates one owner pair. */
export const runUpsert = async (userId: string, key: string, body: Record<string, unknown>): Promise<unknown> =>
	saveAttribute(userId, key, body as { valor?: unknown; visible?: unknown });

/** Shared field write: validates, clears on empty, marks own-media usage for photos. */
export const runSaveField = async (userId: string, def: FieldDef, raw: unknown): Promise<Record<string, string | null>> => {
	let value: string | null;
	try {
		value = def.check(raw);
	} catch (e) {
		if (isFieldError(e)) field400(e);
		throw e;
	}
	await orm().update(users).set({ [def.column]: value } as Partial<typeof users.$inferInsert>).where(eq(users.id, userId));
	if (def.column === 'photoUrl' && value) {
		const m = /^https?:\/\/[^/]+(\/media\/[0-9a-f-]{36})/i.exec(value) ?? /^(\/media\/[0-9a-f-]{36})/i.exec(value);
		if (m) {
			await markMediaUsage(m[1]!.split('?')[0]!.split('/').pop()!, `perfil:${userId}`);
		}
	}
	return { [def.respKey]: value };
};

/**
 * Definición del campo foto de perfil.
 */
export const photoDef: FieldDef = { column: 'photoUrl', bodyKey: 'foto_url', respKey: 'foto_url', check: checkPhoto };
// Claves libres, visibilidad por dato, filtros solo en mapa (decisión del dueño):
// la clave se guarda normalizada (trim + minúsculas) para agrupar "Guiso"/"guiso".

// Claves reservadas de empresa (PERF-04): rubro, dirección, horario y
// contacto solo valen si tipo_cuenta = empresa (400 si no). Sin columnas
// nuevas: viven como atributos. PENDIENTE: una empresa no puede pasar a
// persona con posts de venta publicadas (sin decidir).
/**
 * Claves de atributo reservadas a cuentas empresa (rubro, dirección, horario, contacto).
 */

// ── store-names.ts:  Tienda y nombres de usuario. ──

/**
 * Valida el nombre (nombre + segundos + apellidos) según límites de cuenta.
 * @param raw Cuerpo crudo con first_name, middle_names y last_names.
 * @returns Partes normalizadas.
 * @throws FieldError si alguna parte no cumple.
 */
/** Símbolo exportado `checkNames`. */
export const checkNames = (raw: { first_name?: unknown; middle_names?: unknown; last_names?: unknown }): {
	first: string;
	middles: string[];
	lasts: string[];
} => {
	if (typeof raw.first_name !== 'string' || !raw.first_name.trim() || raw.first_name.trim().length > ACCOUNT_LIMITS.nombre.max)
		throw fieldError('first_name', 'el nombre debe medir 1 a 100 caracteres');
	const midsRaw = raw.middle_names ?? [];
	if (!Array.isArray(midsRaw) || midsRaw.length > ACCOUNT_LIMITS.segundosNames.max)
		throw fieldError('middle_names', 'como mucho 10 segundos nombres');
	const lastsRaw = raw.last_names;
	if (!Array.isArray(lastsRaw) || lastsRaw.length < ACCOUNT_LIMITS.apellidos.min || lastsRaw.length > ACCOUNT_LIMITS.apellidos.max)
		throw fieldError('last_names', 'de 1 a 10 apellidos');
	const first = raw.first_name.trim();
	const middles = midsRaw.map((m) => { if (typeof m !== 'string') throw fieldError('middle_names', 'texto requerido'); return m.trim(); }).filter(Boolean);
	const lasts = (lastsRaw as unknown[]).map((a) => { if (typeof a !== 'string' || !a.trim()) throw fieldError('last_names', 'apellido no vacío requerido'); return (a as string).trim(); });
	if (lasts.length === 0) throw fieldError('last_names', 'de 1 a 10 apellidos');
	return { first, middles, lasts };
}

/**
 * Lee el nombre del usuario desde user_names (partes ordenadas).
 * @param userId Dueño.
 * @returns Nombre en partes (first, middles, lasts).
 */
/** Símbolo exportado `namesOf`. */
export const namesOf = async (userId: string) => {
	const rows = await orm().select().from(userNames).where(eq(userNames.userId, userId));
	const first = rows.filter((f) => f.kind === 'first').sort((a, b) => a.position - b.position).map((f) => f.name)[0] ?? '';
	const middles = rows.filter((f) => f.kind === 'additional').sort((a, b) => a.position - b.position).map((f) => f.name);
	const lasts = rows.filter((f) => f.kind === 'last').sort((a, b) => a.position - b.position).map((f) => f.name);
	return { first_name: first, middle_names: middles, last_names: lasts };
}

