// TYPE: Functional
// ROLE: Privacy: ajustes, sesiones, perfil y copia de datos.
// RESPONSIBILITY: Privacy endpoints, settings read, sessions, profile and data copy.
// DEFINES: ver marcadores por bloque.
import { extractText, type Doc } from '../../../contracts/doc.ts';
import { SETTINGS_DEFAULT, checkBio, checkSettingsPatch, isFieldError, type Settings, withDefaults } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { tokens, userAttributes, userNames, userSettings, users } from '../../../schema/auth.ts';
import { postMessages, posts } from '../../../schema/posts.ts';
import { links, postInteractions } from '../../../schema/social.ts';
import { nowMs } from '../../../time.ts';
import { Contract } from '../../contract.ts';
import { clearSessionCookie, enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import { notify } from '../social/notifications.ts';
import { field400 } from '../world/attributes.ts';
import { checkNames, namesOf, photoDef, publicProfileOf, runSaveField } from '../world/profile.ts';
import { listSessions as fetchSessions, revokeAllExcept, revokeOtherFamily } from './session.ts';
import { consume, emit, revokeFamily, searchLong } from './session.ts';
import { and, desc, eq, gt, inArray, sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── privacy.ts:  Endpoints /me de privacidad (ajustes y exportación de datos propios). ──
/** Password body guarding the data-copy request. */
const PasswordBody = v.object({ password: v.pipe(v.string(), v.minLength(1)) });
/** Link id in the canonical download path. */
const LinkParams = v.object({ id: v.pipe(v.string(), v.minLength(1)) });

/** Formato de descarga de la copia (?formato=): JSON, ZIP o CSV por tabla. */
const DownloadFormatQuery = v.object({
	formato: v.optional(v.picklist(['json', 'zip', 'csv-postas', 'csv-mensajes']), 'json')
});

/** Reads my merged settings. */
export const ReadSettingsContract = {
	path: '/me/ajustes',
	method: 'GET',
	summary: 'Read my settings.',
	tags: ['auth'],
	guards: [requireSession],
	I: [],
	O: v.looseObject({}),
	outcomes: { 200: 'Ajustes' },
	examples: [{ title: 'lee ajustes', answers: {} }]
} satisfies Contract;

/**
 * Saves a partial settings patch (raw JSON through a loose body).
 * The shared checker owns the field rules; nothing saves on 400.
 */
export const WriteSettingsContract = {
	path: '/me/ajustes',
	method: 'PATCH',
	summary: 'Save my settings patch.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: v.looseObject({}) }],
	O: v.looseObject({}),
	outcomes: { 200: 'Guardados' },
	examples: [{ title: 'guarda ajuste', sends: {}, answers: {} }]
} satisfies Contract;

/** Asks for the data copy with the current password (canonical). */
export const RequestExportContract = {
	path: '/me/exportaciones',
	method: 'POST',
	summary: 'Ask for a copy of my data (canonical).',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: PasswordBody }],
	O: v.looseObject({ descarga_url: v.string(), expira_en_secs: v.number() }),
	outcomes: { 202: 'Pedido tomado', 403: 'Clave incorrecta', 429: 'Ya pedida hoy' },
	examples: [{ title: 'pide copia', answers: { descarga_url: '/me/exportaciones/abc', expira_en_secs: 86400 } }]
} satisfies Contract;

/** Downloads the copy through the canonical link id (one use, 24 h). */
export const DownloadExportContract = {
	path: '/me/exportaciones/:id',
	method: 'GET',
	summary: 'Download my data copy (canonical).',
	tags: ['auth'],
	guards: [requireSession],
	I: [
		{ from: 'params', schema: LinkParams },
		{ from: 'query', schema: DownloadFormatQuery }
	],
	O: v.looseObject({}),
	outcomes: { 200: 'Copia' },
	examples: [{ title: 'descarga copia', answers: {} }]
} satisfies Contract;



/**
 * Shared copy request: checks the password and emits the 24 h link.
 * The endpoint only declares the door; the service owns the copy rules.
 */
export const runExportRequest = async (ctx: Ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await requestDataCopy(ctx.user.userId, String(ctx.body['password']));
	return { status: 202, body: { descarga_url: `/me/exportaciones/${out.token}`, expira_en_secs: out.expiresInSecs } };
};

/**
 * Ready Hono app answering GET /me/ajustes.
 * Mount it with `app.route('/', readSettings)`.
 */
export const readSettings = defineEndpoint(ReadSettingsContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return fetchSettings(ctx.user.userId);
});

/**
 * Ready Hono app answering PATCH /me/ajustes.
 * Mount it with `app.route('/', writeSettings)`.
 */
export const writeSettings = defineEndpoint(WriteSettingsContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	let patch: ReturnType<typeof checkSettingsPatch>;
	try {
		patch = checkSettingsPatch(ctx.body);
	} catch (e) {
		if (isFieldError(e)) throw new HTTPException(400, { message: `Datos inválidos: ${e.field}: ${e.message}` });
		throw e;
	}
	const current = await fetchSettings(ctx.user.userId);
	const next = { ...current, ...patch, avisos: { ...current.avisos, ...((patch as { avisos?: object }).avisos ?? {}) } };
	await orm()
		.insert(userSettings)
		.values({ userId: ctx.user.userId, valores: next as never })
		.onConflictDoUpdate({ target: userSettings.userId, set: { valores: next as never, updatedAt: sql`now()` } });
	return next;
});

/**
 * Ready Hono app answering POST /me/exportaciones.
 * Mount it with `app.route('/', requestExport)`.
 */
export const requestExport = defineEndpoint(RequestExportContract, async (ctx) => runExportRequest(ctx));

/**
 * Ready Hono app answering GET /me/exportaciones/:id.
 * Mount it with `app.route('/', downloadExport)`.
 */
export const downloadExport = defineEndpoint(DownloadExportContract, async (ctx, c) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const formato = String(ctx.query['formato'] ?? 'json') as ExportFormat;
	const out = await downloadDataCopyAs(ctx.user.userId, String(ctx.params['id']), formato);
	if (formato === 'json') {
		c.header('Content-Disposition', 'attachment; filename="mis-datos.json"');
		return out.body;
	}
	return out;
});

// ── settings.ts:  Lectura única de ajustes de privacidad y avisos (PRIV-02). ──
/** Símbolo exportado `fetchSettings`. */
export const fetchSettings = async (userId: string): Promise<Settings> => {
	try {
		const rows = await orm().select({ values: userSettings.valores }).from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
		if (!rows[0]) return structuredClone(SETTINGS_DEFAULT);
		return withDefaults(rows[0].values as unknown);
	} catch {
		return structuredClone(SETTINGS_DEFAULT);
	}
}

/** Mapa de ajustes por lote (evita N+1 en listados). */
export const fetchSettingsFor = async (ids: string[]): Promise<Map<string, Settings>> => {
	const out = new Map<string, Settings>();
	if (!ids.length) return out;
	try {
		const rows = await orm().select({ userId: userSettings.userId, values: userSettings.valores }).from(userSettings).where(inArray(userSettings.userId, ids));
		for (const entry of rows) out.set(entry.userId, withDefaults(entry.values as unknown));
	} catch { /* defaults abajo */ }
	for (const id of ids) if (!out.has(id)) out.set(id, structuredClone(SETTINGS_DEFAULT));
	return out;
}

// ── sessions.ts:  Endpoints GET/DELETE /sesiones (familias de sesión vigentes). ──
/** Family in the path: valid uuid or 404 without oracle (same as missing). */
const FamilyParams = v.object({ familia: v.pipe(v.string(), v.uuid()) });

/**
 * Lists the caller's live session families (the current one flagged).
 * Needs session only: no origin, no quota.
 */
export const ListSessionsContract = {
	path: '/sesiones',
	method: 'GET',
	summary: 'List my live session families.',
	tags: ['auth'],
	guards: [requireSession],
	I: [],
	O: v.array(v.looseObject({})),
	outcomes: { 200: 'Sesiones' },
	examples: [{ title: 'lista sesiones', answers: [] }]
} satisfies Contract;

/**
 * Closes one family of mine; someone else's (or missing) is 404.
 * Closing the current one also clears the cookie (equals logout).
 */
export const CloseSessionContract = {
	path: '/sesiones/:familia',
	method: 'DELETE',
	summary: 'Close one of my session families.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: FamilyParams }],
	O: v.looseObject({ cerrada: v.boolean(), actual: v.boolean() }),
	outcomes: { 200: 'Cerrada' },
	examples: [{ title: 'cierra una', answers: { cerrada: true, actual: false } }]
} satisfies Contract;

/** Closes every family of mine except the current one. */
export const CloseOtherSessionsContract = {
	path: '/sesiones',
	method: 'DELETE',
	summary: 'Close every session family except the current one.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'query', schema: v.object({ excepto: v.optional(v.picklist(['actual'])) }) }],
	O: v.looseObject({ cerradas: v.number() }),
	outcomes: { 200: 'Cerradas' },
	examples: [{ title: 'cierra otras', answers: { cerradas: 2 } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /sesiones.
 * Mount it with `app.route('/', listSessions)`.
 */
export const listSessions = defineEndpoint(ListSessionsContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return fetchSessions(ctx.user.userId, ctx.user.familyId);
});

/**
 * Ready Hono app answering DELETE /sesiones/:familia.
 * Mount it with `app.route('/', closeSession)`.
 */
export const closeSession = defineEndpoint(CloseSessionContract, async (ctx, c) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const family = String(ctx.params['familia']);
	if (family === 'actual' || family === 'otras')
		throw new HTTPException(404, { message: 'No encontrado' });
	if (ctx.user.familyId === family) {
		await revokeFamily(family);
		clearSessionCookie(c);
		return { cerrada: true, actual: true };
	}
	await revokeOtherFamily(family, ctx.user.userId);
	return { cerrada: true, actual: false };
});

/**
 * Ready Hono app answering DELETE /sesiones.
 * Mount it with `app.route('/', closeOtherSessions)`.
 */
export const closeOtherSessions = defineEndpoint(CloseOtherSessionsContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	if (!ctx.user.familyId) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const closed = await revokeAllExcept(ctx.user.userId, ctx.user.familyId);
	return { cerradas: closed };
});

// ── profile.ts:  Endpoints GET/PATCH /me/perfil (bio y nombres en una sola llamada). ──
/** Bio and/or names in one body: unknown leaves let the shared rules decide. */
const ProfileBody = v.object({
	bio: v.optional(v.unknown()),
	foto_url: v.optional(v.unknown(), undefined),
	first_name: v.optional(v.unknown()),
	middle_names: v.optional(v.unknown()),
	last_names: v.optional(v.unknown())
});

/**
 * Own public profile: the same representation as GET /usuarios/:username.
 */
export const ReadOwnProfileContract = {
	path: '/me/perfil',
	method: 'GET',
	summary: 'Read my public profile.',
	tags: ['auth'],
	guards: [requireSession],
	I: [],
	O: v.looseObject({}),
	outcomes: { 200: 'Perfil' },
	examples: [{ title: 'mi perfil', answers: {} }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /me/perfil.
 * Mount it with `app.route('/', readOwnProfile)`.
 */
export const readOwnProfile = defineEndpoint(ReadOwnProfileContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const rows = await orm().select({ username: users.username }).from(users).where(eq(users.id, ctx.user.userId)).limit(1);
	if (!rows[0]) throw new HTTPException(404, { message: 'No encontrado' });
	return publicProfileOf(rows[0].username, ctx.user.userId);
});

/**
 * Profile edit: every present key persists, missing keys stay untouched.
 * At least one key must travel; names always come as a full trio.
 */
export const UpdateProfileContract = {
	path: '/me/perfil',
	method: 'PATCH',
	summary: 'Edit my bio, photo and names.',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: ProfileBody }],
	O: v.looseObject({}),
	outcomes: { 200: 'Perfil' },
	examples: [{ title: 'edita bio', sends: { bio: 'Hola' }, answers: { bio: 'Hola' } }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /me/perfil.
 * Mount it with `app.route('/', updateProfile)`.
 */
export const updateProfile = defineEndpoint(UpdateProfileContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const raw = ctx.body as Record<string, unknown>;
	const bringsBio = 'bio' in raw;
	const bringsPhoto = 'foto_url' in raw;
	const bringsNames = 'first_name' in raw || 'middle_names' in raw || 'last_names' in raw;
	if (!bringsBio && !bringsPhoto && !bringsNames) {
		throw new HTTPException(400, { message: 'Datos inválidos: cuerpo: al menos bio, foto_url o nombres' });
	}
	const callerId = ctx.user.userId;
	let bio: string | null | undefined;
	if (bringsBio) {
		try {
			bio = checkBio(raw['bio']);
		} catch (e) {
			field400(e);
		}
		await orm()
			.update(users)
			.set({ bio: bio! } as Partial<typeof users.$inferInsert>)
			.where(eq(users.id, callerId));
	}
	let names: { first_name: string; middle_names: string[]; last_names: string[] } | undefined;
	if (bringsNames) {
		if (!('first_name' in raw && 'middle_names' in raw && 'last_names' in raw)) {
			throw new HTTPException(400, {
				message: 'Datos inválidos: nombres: first_name, middle_names y last_names requeridos juntos'
			});
		}
		let parsed: { first: string; middles: string[]; lasts: string[] };
		try {
			parsed = checkNames(raw as { first_name?: unknown; middle_names?: unknown; last_names?: unknown });
		} catch (e) {
			field400(e);
			throw e;
		}
		const snapshot = parsed!;
		await orm().transaction(async (tx) => {
			await tx.delete(userNames).where(eq(userNames.userId, callerId));
			const rows: Array<{ userId: string; kind: string; name: string; position: number }> = [
				{ userId: callerId, kind: 'first', name: snapshot.first, position: 1 },
				...snapshot.middles.map((m, i) => ({ userId: callerId, kind: 'additional', name: m, position: i + 1 })),
				...snapshot.lasts.map((l, i) => ({ userId: callerId, kind: 'last', name: l, position: i + 1 }))
			];
			for (const row of rows) await tx.insert(userNames).values(row);
		});
		names = { first_name: snapshot.first, middle_names: snapshot.middles, last_names: snapshot.lasts };
	}
	const out: Record<string, unknown> = {};
	if (bringsBio) out['bio'] = bio;
	if (bringsPhoto) Object.assign(out, await runSaveField(callerId, photoDef, raw['foto_url']));
	if (bringsNames) Object.assign(out, names);
	else if (bringsBio) Object.assign(out, await namesOf(callerId));
	return out;
});

// ── export-data.ts:  Exportación de data propios (PRIV-05): armar el JSON descargable. ──
/** Símbolo exportado `DAY_SECS`. */
export const DAY_SECS = 24 * 60 * 60;

// Pide la copia: verifica la clave actual, limita a una por día y genera el
// JSON al momento (sin job pesado: el enlace es la respuesta y vence en 24 h).
// Falla si: clave incorrecta (403), ya pidió una hoy (429 con Retry-After).
/**
 * Pide la copia de datos propios: verifica la clave y emite un enlace de un solo uso válido 24 h.
 * @param userId - Id del dueño que pide su copia.
 * @param password - Clave actual en claro para verificar identidad.
 * @returns Token de descarga y segundos hasta el vencimiento.
 * @throws HTTPException 403 si la clave no coincide; 429 si ya pidió una hoy.
 */
/** Símbolo exportado `requestDataCopy`. */
export const requestDataCopy = async (userId: string, password: string): Promise<{ token: string; expiresInSecs: number }> => {
	const rows = await orm()
		.select({ passHash: users.passHash })
		.from(users)
		.where(and(eq(users.id, userId), eq(users.deleted, false)))
		.limit(1);
	const u = rows[0];
	const ok = u ? await Bun.password.verify(password, u.passHash) : false;
	if (!ok) throw new HTTPException(403, { message: 'la contraseña no coincide' });
	const previous = await orm()
		.select({ createdAt: tokens.createdAt })
		.from(tokens)
		.where(
			and(
				eq(tokens.userId, userId),
				eq(tokens.kind, 'datos_export'),
				gt(tokens.createdAt, sql`now() - interval '24 hours'`)
			)
		)
		.orderBy(desc(tokens.createdAt))
		.limit(1);
	const previousOne = previous[0]?.createdAt;
	if (previousOne) {
		const waitSecs = Math.max(1, Math.ceil((previousOne.getTime() + DAY_SECS * 1000 - nowMs()) / 1000));
		throw new HTTPException(429, { message: 'ya pediste tu copia hoy', cause: { retryAfterSecs: waitSecs } });
	}
	const data = await buildExport(userId);
	const issued = await emit({
		userId,
		kind: 'datos_export',
		ttlSecs: DAY_SECS,
		payload: JSON.stringify(data)
	});
	// PRIV-05 paso 2 del flujo: la copia queda lista al momento y se avisa
	// en la bandeja propia (best-effort: si el aviso falla, el enlace vale igual).
	try {
		await notify({ destinatario: userId, type: 'datos_listos' });
	} catch { /* el enlace ya quedó */ }
	return { token: issued.raw, expiresInSecs: DAY_SECS };
}

// Sirve la copia: el token debe ser datos_export vigente del mismo usuario
// (sesión exigida en la ruta). Enlace de un solo uso: al descargar se marca
// usado y un segundo intento da 404. Vencido, usado, ajeno o inexistente → 404 sin oráculo.
/**
 * Sirve la copia pedida: valida el token y lo consume (un solo uso).
 * @param userId - Id del dueño; debe coincidir con el del token.
 * @param raw - Token de descarga emitido por `requestDataCopy`.
 * @returns JSON con perfil, postas, mensajes propios, vínculos y guardados.
 * @throws HTTPException 404 si el token venció, ya se usó, es ajeno o no existe.
 */
/** Símbolo exportado `downloadDataCopy`. */
export const downloadDataCopy = async (userId: string, raw: string): Promise<Record<string, unknown>> => {
	let row;
	try {
		row = await searchLong(raw);
	} catch (e) {
		if (e instanceof HTTPException && e.status === 401)
			throw new HTTPException(404, { message: 'No encontrado' });
		throw e;
	}
	if (row.kind !== 'datos_export' || row.userId !== userId)
		throw new HTTPException(404, { message: 'No encontrado' });
	if (!row.payload) throw new HTTPException(404, { message: 'No encontrado' });
	const data = JSON.parse(row.payload) as Record<string, unknown>;
	await consume(row.id);
	return data;
}

/** Formatos de descarga de la copia (el ZIP trae JSON + ambos CSV). */
export type ExportFormat = 'json' | 'zip' | 'csv-postas' | 'csv-mensajes';

/**
 * Sirve la copia en el formato pedido (misma llave de un solo uso que el JSON).
 * @param userId Id del dueño; debe coincidir con el del token.
 * @param raw Token de descarga emitido por `requestDataCopy`.
 * @param format Formato de salida.
 * @returns Respuesta con forma explícita (bytes + tipo + nombre de archivo).
 * @throws HTTPException 404 si el token venció, ya se usó, es ajeno o no existe.
 */
/** Símbolo exportado `downloadDataCopyAs`. */
export const downloadDataCopyAs = async (
	userId: string,
	raw: string,
	format: ExportFormat
): Promise<{ status: number; body: unknown; headers: Record<string, string> }> => {
	const data = await downloadDataCopy(userId, raw);
	const enc = new TextEncoder();
	if (format === 'zip') {
		const files = copyFiles(data);
		return {
			status: 200,
			body: toZip(files),
			headers: {
				'Content-Type': 'application/zip',
				'Content-Disposition': 'attachment; filename="mis-datos.zip"'
			}
		};
	}
	if (format === 'csv-postas' || format === 'csv-mensajes') {
		const want = format === 'csv-postas' ? 'postas.csv' : 'mensajes.csv';
		const file = copyFiles(data).find((f) => f.name === want)!;
		return {
			status: 200,
			body: file.data,
			headers: {
				'Content-Type': 'text/csv; charset=utf-8',
				'Content-Disposition': `attachment; filename="${want}"`
			}
		};
	}
	return { status: 200, body: data, headers: {} };
};

// Arma la copia: perfil, atributos, posts, mensajes propios, vínculos y
// guardados. Nunca incluye hashes, tokens ni data de terceros (los vínculos
// solo llevan usernames, los mensajes solo los que escribió el dueño).
const buildExport = async (userId: string): Promise<Record<string, unknown>> => {
	const db = orm();
	const perfil = await db
		.select({
			username: users.username,
			email: users.email,
			phone: users.phone,
			fotoUrl: users.photoUrl,
			bio: users.bio,
			accountType: users.accountType,
			visibilidad: users.visibility,
			createdAt: users.createdAt
		})
		.from(users)
		.where(eq(users.id, userId))
		.limit(1);
	const names = await db
		.select({ kind: userNames.kind, name: userNames.name, position: userNames.position })
		.from(userNames)
		.where(eq(userNames.userId, userId));
	const atributos = await db
		.select({ clave: userAttributes.key, valor: userAttributes.value, visible: userAttributes.visible })
		.from(userAttributes)
		.where(eq(userAttributes.userId, userId));
	const myPostas = await db
		.select({
			id: posts.id,
			doc: posts.doc,
			canal: posts.canal,
			visibilidad: posts.visibility,
			resolved: posts.resolved,
			createdAt: posts.createdAt
		})
		.from(posts)
		.where(eq(posts.authorId, userId));
	const myMessages = await db
		.select({
			id: postMessages.id,
			contextoTipo: postMessages.contextType,
			contextoId: postMessages.contextId,
			cuerpo: postMessages.body,
			createdAt: postMessages.createdAt
		})
		.from(postMessages)
		.where(eq(postMessages.authorId, userId));
	const userLinks = await db.select().from(links).where(sql`${links.originId} = ${userId} OR ${links.destinationId} = ${userId}`);
	const counterparts = [...new Set(userLinks.flatMap((v) => [v.originId, v.destinationId]).filter((id) => id !== userId))];
	const otherNames = counterparts.length
		? await db.select({ id: users.id, username: users.username }).from(users).where(sql`${users.id} IN (${sql.join(counterparts.map((id) => sql`${id}`), sql`, `)})`)
		: [];
	const nameOf = new Map(otherNames.map((n) => [n.id, n.username] as const));
	const guardados = await db
		.select({ postId: postInteractions.postId, tipo: postInteractions.type, createdAt: postInteractions.createdAt })
		.from(postInteractions)
		.where(and(eq(postInteractions.userId, userId), eq(postInteractions.type, 'guardado')));
	return {
		version: 1,
		perfil: perfil[0] ?? null,
		names,
		atributos,
		postas: myPostas,
		posts: myPostas,
		mensajes_propios: myMessages,
		vinculos: userLinks.map((v) => ({
			type: v.type,
			estado: v.status,
			origen: v.originId === userId ? 'yo' : (nameOf.get(v.originId) ?? '?'),
			destino: v.destinationId === userId ? 'yo' : (nameOf.get(v.destinationId) ?? '?'),
			createdAt: v.createdAt
		})),
		links: userLinks.map((v) => ({
			type: v.type,
			estado: v.status,
			origen: v.originId === userId ? 'yo' : (nameOf.get(v.originId) ?? '?'),
			destino: v.destinationId === userId ? 'yo' : (nameOf.get(v.destinationId) ?? '?'),
			createdAt: v.createdAt
		})),
		guardados
	};
}

// ── export-format.ts:  Serialización de la copia de datos (CSV y ZIP sin compresión). ──
type PostRow = {
	id: string;
	doc: unknown;
	canal: string;
	visibilidad: string;
	createdAt: Date | string;
};

// Fila de mensaje propio normalizada (el JSON de wire trae claves españolas).
type MessageRow = {
	id: string;
	contextType: string;
	contextId: string;
	cuerpo: string;
	createdAt: Date | string;
};

/** Fecha ISO de un Date o string (la copia serializada trae strings). */
const isoOf = (v: Date | string): string => (v instanceof Date ? v.toISOString() : String(v));

/**
 * Celda CSV según RFC 4180: comillas dobles si hay coma, comilla o salto.
 * @param v Valor crudo.
 * @returns Celda escapada.
 */
const cellOf = (v: unknown): string => {
	const s = v === null || v === undefined ? '' : String(v);
	return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/**
 * Filas a CSV con BOM para que Excel lo abra como UTF-8.
 * @param headers Encabezados.
 * @param rows Filas de celdas.
 * @returns Texto CSV.
 */
const rowsToCsv = (headers: string[], rows: string[][]): string =>
	`﻿${[headers, ...rows].map((r) => r.map(cellOf).join(',')).join('\n')}\n`;

/** Tabla de CRC-32 (IEEE) para el ZIP. */
const CRC_TABLE = (() => {
	const t = new Uint32Array(256);
	for (let n = 0; n < 256; n++) {
		let c = n;
		for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
		t[n] = c;
	}
	return t;
})();

/**
 * CRC-32 de un buffer.
 * @param data Bytes.
 * @returns CRC-32 sin signo.
 */
const crc32 = (data: Uint8Array): number => {
	let c = 0xffffffff;
	for (const b of data) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
	return (c ^ 0xffffffff) >>> 0;
};

/** Concatena buffers. */
const concat = (parts: Uint8Array[]): Uint8Array => {
	const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
	let at = 0;
	for (const p of parts) {
		out.set(p, at);
		at += p.length;
	}
	return out;
};

/** Escribe un entero de 16 bits little-endian. */
const u16 = (v: number): Uint8Array => new Uint8Array([v & 0xff, (v >> 8) & 0xff]);

/** Escribe un entero de 32 bits little-endian. */
const u32 = (v: number): Uint8Array =>
	new Uint8Array([v & 0xff, (v >> 8) & 0xff, (v >> 16) & 0xff, (v >> 24) & 0xff]);

/** Archivo dentro del ZIP (nombre ASCII, bytes crudos). */
export type ZipFile = { name: string; data: Uint8Array };

/**
 * Empaqueta archivos en un ZIP con entradas almacenadas (método 0, sin
 * compresión). Válido según APPNOTE y legible por cualquier descompresor.
 * @param files Archivos a incluir.
 * @returns Bytes del ZIP.
 */
/** Símbolo exportado `toZip`. */
export const toZip = (files: ZipFile[]): Uint8Array => {
	const enc = new TextEncoder();
	const body: Uint8Array[] = [];
	const central: Uint8Array[] = [];
	let offset = 0;
	for (const f of files) {
		const name = enc.encode(f.name);
		const crc = crc32(f.data);
		body.push(
			concat([
				u32(0x04034b50),
				u16(20),
				u16(0),
				u16(0),
				u16(0),
				u16(0),
				u32(crc),
				u32(f.data.length),
				u32(f.data.length),
				u16(name.length),
				u16(0),
				name,
				f.data
			])
		);
		central.push(
			concat([
				u32(0x02014b50),
				u16(20),
				u16(20),
				u16(0),
				u16(0),
				u16(0),
				u16(0),
				u32(crc),
				u32(f.data.length),
				u32(f.data.length),
				u16(name.length),
				u16(0),
				u16(0),
				u16(0),
				u16(0),
				u32(0),
				u32(offset),
				name
			])
		);
		offset += 30 + name.length + f.data.length;
	}
	const centralBytes = concat(central);
	return concat([
		...body,
		centralBytes,
		concat([
			u32(0x06054b50),
			u16(0),
			u16(0),
			u16(files.length),
			u16(files.length),
			u32(centralBytes.length),
			u32(offset),
			u16(0)
		])
	]);
};

/**
 * Deriva los tres archivos de la copia desde el payload JSON.
 * @param data Payload tal como lo arma buildExport.
 * @returns JSON, CSV de postas y CSV de mensajes propios.
 */
/** Símbolo exportado `copyFiles`. */
export const copyFiles = (data: Record<string, unknown>): ZipFile[] => {
	const enc = new TextEncoder();
	const postas = (data['postas'] as PostRow[] | undefined) ?? [];
	const messages = ((data['mensajes_propios'] as Record<string, unknown>[] | undefined) ?? []).map(
		(wire) => ({
			id: String(wire['id'] ?? ''),
			// Claves de wire en español (formato público versionado): se leen por string.
			contextType: String(wire['contextoTipo'] ?? ''),
			contextId: String(wire['contextoId'] ?? ''),
			cuerpo: String(wire['cuerpo'] ?? ''),
			createdAt: String(wire['createdAt'] ?? '')
		})
	);
	const postCsv = rowsToCsv(
		['id', 'canal', 'texto', 'visibilidad', 'creado'],
		postas.map((p) => [p.id, p.canal, extractText((p.doc ?? []) as Doc), p.visibilidad, isoOf(p.createdAt)])
	);
	const messageCsv = rowsToCsv(
		['id', 'contexto_tipo', 'contexto_id', 'cuerpo', 'creado'],
		messages.map((m) => [m.id, m.contextType, m.contextId, m.cuerpo, isoOf(m.createdAt)])
	);
	return [
		{ name: 'mis-datos.json', data: enc.encode(JSON.stringify(data, null, 2)) },
		{ name: 'postas.csv', data: enc.encode(postCsv) },
		{ name: 'mensajes.csv', data: enc.encode(messageCsv) }
	];
};
