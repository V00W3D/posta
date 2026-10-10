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
import { fetchSettings } from '../auth/settings.ts';
import { markMediaUsage } from '../media/common.ts';
import { blockedBetween } from '../social/blocks.ts';
import { countNetwork } from '../social/network.ts';
import { field400, saveAttribute, visibleAttributesByUser } from './attributes.ts';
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


// Propósito: aceptar horarios "día franja" legibles sin imponer un formato rígido.
// Decisión que toma: exige al menos un día (lun..dom) y una franja HH:MM-HH:MM.
// Falla con false si falta día o franja; si falla, el PUT responde 400 sin persistir.
// Los valores viven en user_atributos: rige ATTRIBUTE_LIMITS.valor (1–30).
/**
 * Valida un horario "día + franja" (exige día lun..dom y franja HH:MM-HH:MM válida).
 * @param raw Texto crudo.
 * @returns True si es válido.
 */
/** Símbolo exportado `horarioValid`. */

// ── get-public-profile.ts:  Endpoints GET /usuarios/:username/perfil (public profile). ──
const UsernameParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: public profile (404 when blocked or missing).
 */
export const GetPublicProfileContract = {
	path: '/usuarios/:username/perfil',
	method: 'GET',
	summary: 'Read the public profile of a user.',
	tags: ['world'],
	guards: [],
	I: [{ from: 'params', schema: UsernameParams }],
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
	return publicProfileOf(String(ctx.params['username']), viewer);
});

// ── get-memoria.ts:  Endpoint GET /cuenta/memoria (la Memoria: veredictos, tratos y reputación propios). ──
/** Contrato: memoria propia; requiere sesión; apagada = {enabled:false}. */
export const GetMemoriaContract = {
	path: '/cuenta/memoria',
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

/** Shared field read: returns the owner's current value. */
export const runReadField = async (userId: string, def: FieldDef): Promise<Record<string, string | null>> => {
	const u = await orm().select({ [def.column]: users[def.column] }).from(users).where(eq(users.id, userId)).limit(1);
	return { [def.respKey]: (u[0] as Record<string, string | null> | undefined)?.[def.column] ?? null };
};

/**
 * Definición del campo foto de perfil.
 */
export const photoDef: FieldDef = { column: 'photoUrl', bodyKey: 'foto_url', respKey: 'foto_url', check: checkPhoto };
/**
 * Definición del campo bio de perfil.
 */
export const bioDef: FieldDef = { column: 'bio', bodyKey: 'bio', respKey: 'bio', check: checkBio };
// Claves libres, visibilidad por dato, filtros solo en mapa (decisión del dueño):
// la clave se guarda normalizada (trim + minúsculas) para agrupar "Guiso"/"guiso".

// Claves reservadas de empresa (PERF-04): rubro, dirección, horario y
// contacto solo valen si tipo_cuenta = empresa (400 si no). Sin columnas
// nuevas: viven como atributos. PENDIENTE: una empresa no puede pasar a
// persona con posts de venta publicadas (sin decidir).
/**
 * Claves de atributo reservadas a cuentas empresa (rubro, dirección, horario, contacto).
 */

// ── read-bio.ts:  Endpoint GET /cuenta/bio (owner bio read). ──
/**
 * The contract removes all doubt: session read of the owner bio.
 */
export const ReadBioContract = {
	path: '/cuenta/bio',
	method: 'GET',
	summary: 'Read the owner bio.',
	tags: ['world'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'mi bio', answers: { bio: null } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/bio.
 * Mount it with `app.route('/', readBio)`.
 */
export const readBio = defineEndpoint(ReadBioContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runReadField(ctx.user.userId, bioDef);
});

// ── update-bio.ts:  Endpoint PATCH /cuenta/bio (owner bio write). ──
const BioBody = v.object({ bio: v.optional(v.unknown(), null) });

/**
 * The contract removes all doubt: session write (origin + session), bio up to 280 chars (empty clears).
 */
export const UpdateBioContract = {
	path: '/cuenta/bio',
	method: 'PATCH',
	summary: 'Update the owner bio.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: BioBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'bio', sends: { bio: 'Hola' }, answers: { bio: 'Hola' } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/bio.
 * Mount it with `app.route('/', updateBio)`.
 */
export const updateBio = defineEndpoint(UpdateBioContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runSaveField(ctx.user.userId, bioDef, (ctx.body as Record<string, unknown>)['bio']);
});

// ── read-photo.ts:  Endpoints GET /cuenta/foto (owner photo read). ──
/**
 * The contract removes all doubt: session read of the owner photo.
 */
export const ReadPhotoContract = {
	path: '/cuenta/foto',
	method: 'GET',
	summary: 'Read the owner photo.',
	tags: ['world'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'mi foto', answers: { foto_url: null } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/foto.
 * Mount it with `app.route('/', readPhoto)`.
 */
export const readPhoto = defineEndpoint(ReadPhotoContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runReadField(ctx.user.userId, photoDef);
});

// ── update-photo.ts:  Endpoints PATCH /cuenta/foto (owner photo write). ──
const PhotoBody = v.object({ foto_url: v.optional(v.unknown(), null) });

/**
 * The contract removes all doubt: session write (origin + session), photo URL or empty (clears).
 */
export const UpdatePhotoContract = {
	path: '/cuenta/foto',
	method: 'PATCH',
	summary: 'Update the owner photo.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: PhotoBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'foto', sends: { foto_url: null }, answers: { foto_url: null } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/foto.
 * Mount it with `app.route('/', updatePhoto)`.
 */
export const updatePhoto = defineEndpoint(UpdatePhotoContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runSaveField(ctx.user.userId, photoDef, (ctx.body as Record<string, unknown>)['foto_url']);
});

// ── read-names.ts:  Endpoint GET /cuenta/nombres (owner names read). ──
/**
 * The contract removes all doubt: session read of the owner names.
 */
export const ReadNamesContract = {
	path: '/cuenta/nombres',
	method: 'GET',
	summary: 'Read the owner names.',
	tags: ['world'],
	guards: [requireSession],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'mis nombres', answers: { first_name: '' } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/nombres.
 * Mount it with `app.route('/', readNames)`.
 */
export const readNames = defineEndpoint(ReadNamesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return namesOf(ctx.user.userId);
});

// ── update-names.ts:  Endpoint PATCH /cuenta/nombres (owner names replace in one transaction). ──
const NamesBody = v.object({
	first_name: v.optional(v.unknown()),
	middle_names: v.optional(v.unknown()),
	last_names: v.optional(v.unknown())
});

/**
 * The contract removes all doubt: session write (origin + session), replaces names in one transaction.
 */
export const UpdateNamesContract = {
	path: '/cuenta/nombres',
	method: 'PATCH',
	summary: 'Replace the owner names.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: NamesBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'nombres', sends: { first_name: 'Juan', last_names: ['Pérez'] }, answers: { first_name: 'Juan' } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/nombres.
 * Mount it with `app.route('/', updateNames)`.
 */
export const updateNames = defineEndpoint(UpdateNamesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const me = ctx.user.userId;
	let n: { first: string; middles: string[]; lasts: string[] };
	try {
		n = checkNames(ctx.body as Record<string, unknown>);
	} catch (e) {
		field400(e);
	}
	await orm().transaction(async (t) => {
		await t.delete(userNames).where(eq(userNames.userId, me));
		const rows: Array<{ userId: string; kind: string; name: string; position: number }> = [
			{ userId: me, kind: 'first', name: n!.first, position: 1 },
			...n!.middles.map((m, i) => ({ userId: me, kind: 'additional', name: m, position: i + 1 })),
			...n!.lasts.map((a, i) => ({ userId: me, kind: 'last', name: a, position: i + 1 }))
		];
		for (const f of rows) await t.insert(userNames).values(f);
	});
	return { first_name: n!.first, middle_names: n!.middles, last_names: n!.lasts };
});

// ── store-names.ts:  Tienda y nombres de usuario. ──
/**
 * Tienda del dueño (rubro, dirección, horario, contacto; viven como atributos).
 */
export type Store = { rubro: string | null; direccion: string | null; horario: string | null; contacto: string | null };

/** Valida un horario legible (día + franja HH:MM-HH:MM). */
export const horarioValid = (raw: string): boolean => {
	const v = raw.trim().toLowerCase();
	if (v.length < ATTRIBUTE_LIMITS.valor.min || v.length > ATTRIBUTE_LIMITS.valor.max) return false;
	const dias = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
	if (!dias.some((d) => v.includes(d))) return false;
	const m = v.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
	if (!m) return false;
	const h = [Number(m[1]), Number(m[3])];
	const mi = [Number(m[2]), Number(m[4])];
	if (h.some((x) => x < 0 || x > 23) || mi.some((x) => x < 0 || x > 59)) return false;
	return h[0] * 60 + mi[0] < h[1] * 60 + mi[1];
}

// Guarda la tienda del dueño: solo empresa (persona → 403); horario inválido → 400.
// Efecto: hace upsert de las claves provistas como atributos visibles.
/**
 * Guarda la tienda del dueño como atributos visibles (solo empresa).
 * @param userId Dueño.
 * @param body Campos a guardar.
 * @returns La tienda resultante.
 * @throws HTTPException 403 si no es empresa; 400 si el horario u otro campo es inválido.
 */
/** Símbolo exportado `saveStore`. */
export const saveStore = async (userId: string, body: Record<string, unknown>): Promise<Store> => {
	const db = orm();
	const me = await db.select({ tipo: users.accountType }).from(users).where(eq(users.id, userId)).limit(1);
	const tipo = (me[0]?.tipo as string | undefined) ?? 'persona';
	if (tipo !== 'empresa') throw new HTTPException(403, { message: 'No tenés permiso para eso' });
	const campos: Array<'rubro' | 'direccion' | 'horario' | 'contacto'> = ['rubro', 'direccion', 'horario', 'contacto'];
	for (const k of campos) {
		const v = body[k];
		if (v === undefined) continue;
		if (typeof v !== 'string' || v.trim().length < ATTRIBUTE_LIMITS.valor.min || v.trim().length > ATTRIBUTE_LIMITS.valor.max)
			throw new HTTPException(400, { message: `Datos inválidos: ${k}: texto de 1 a 30 caracteres` });
		if (k === 'horario' && !horarioValid(v))
			throw new HTTPException(400, { message: 'Datos inválidos: horario: día y franja HH:MM-HH:MM requeridos' });
	}
	for (const k of campos) {
		const v = body[k];
		if (v === undefined) continue;
		await saveAttribute(userId, k, { valor: (v as string).trim(), visible: true });
	}
	const rows = await db
		.select({ clave: userAttributes.key, valor: userAttributes.value })
		.from(userAttributes)
		.where(eq(userAttributes.userId, userId));
	const get = (k: string) => rows.find((f) => f.clave === k)?.valor ?? null;
	return { rubro: get('rubro'), direccion: get('direccion'), horario: get('horario'), contacto: get('contacto') };
}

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

// ── update-store.ts:  Endpoint PUT /me/tienda (company store data). ──
/**
 * The contract removes all doubt: session write (origin + session),
 * company accounts only (persona → 403 from the service).
 */
export const UpdateStoreContract = {
	path: '/me/tienda',
	method: 'PUT',
	summary: 'Save the company store data.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: v.record(v.string(), v.unknown()) }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'tienda', sends: { rubro: 'pan' }, answers: {} }]
} satisfies Contract;

/**
 * Ready Hono app answering PUT /me/tienda.
 * Mount it with `app.route('/', updateStore)`.
 */
export const updateStore = defineEndpoint(UpdateStoreContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// La regla empresa-vs-persona vive en el servicio a propósito: requiere juicio, no declaración.
	return saveStore(ctx.user.userId, ctx.body as Record<string, unknown>);
});
