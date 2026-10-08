// TYPE: Functional
// ROLE: Endpoints /me de privacidad (ajustes y exportación de datos propios).
// RESPONSIBILITY: Declarar los seis contratos y delegar a los services de
// privacidad sin SQL propio, salvo el guardado de ajustes.
// MAIN OPERATION: readSettings (+ 5) are ready Hono apps.

import { sql } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { checkSettingsPatch, isFieldError } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { userSettings } from '../../../schema/auth.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { fetchSettings as fetchStoredSettings } from '../auth/settings.ts';
import { requestDataCopy, downloadDataCopy } from '../auth/export-data.ts';
import { defineEndpoint, type Ctx } from '../../mount.ts';
import { aliasRedirect } from '../../alias-redirect.ts';
import type { Contract } from '../../contract.ts';

/** Password body guarding the data-copy request. */
const PasswordBody = v.object({ password: v.pipe(v.string(), v.minLength(1)) });
/** Token query downloading the copy through the compat path. */
const TokenQuery = v.object({ token: v.pipe(v.string(), v.minLength(1)) });
/** Link id in the canonical download path. */
const LinkParams = v.object({ id: v.pipe(v.string(), v.minLength(1)) });

/** Reads my merged settings. */
export const ReadSettingsContract = {
	path: '/me/ajustes',
	method: 'GET',
	summary: 'Read my settings.',
	tags: ['auth'],
	guards: [requireSession],
	I: [],
	O: v.looseObject({}),
	outcomes: { 200: 'Ajustes', 401: 'Sin sesión' },
	examples: [{ title: 'lee ajustes', answers: {}, code: 200 }]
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
	outcomes: { 200: 'Guardados', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'guarda ajuste', sends: {}, answers: {}, code: 200 }]
} satisfies Contract;

/** Asks for the data copy with the current password (canonical). */
export const RequestExportContract = {
	path: '/me/exportar',
	method: 'POST',
	summary: 'Ask for a copy of my data (canonical).',
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: PasswordBody }],
	O: v.looseObject({ descarga_url: v.string(), expira_en_secs: v.number() }),
	outcomes: { 200: 'Pedido tomado', 400: 'Datos inválidos', 401: 'Sin sesión', 403: 'Clave incorrecta', 429: 'Ya pedida hoy' },
	examples: [{ title: 'pide copia', answers: { descarga_url: '/me/datos?token=abc', expira_en_secs: 86400 }, code: 200 }]
} satisfies Contract;

/** Downloads the copy through the canonical link id (one use, 24 h). */
export const DownloadExportContract = {
	path: '/me/exportar/:id',
	method: 'GET',
	summary: 'Download my data copy (canonical).',
	tags: ['auth'],
	guards: [requireSession],
	I: [{ from: 'params', schema: LinkParams }],
	O: v.looseObject({}),
	outcomes: { 200: 'Copia', 401: 'Sin sesión', 404: 'No encontrada' },
	examples: [{ title: 'descarga copia', answers: {}, code: 200 }]
} satisfies Contract;

/** Same copy request under the compat alias path. */
export const RequestDataAliasContract = {
	...RequestExportContract,
	path: '/me/datos',
	summary: 'Ask for a copy of my data.'
} satisfies Contract;

/** Same copy download under the compat query path. */
export const DownloadDataAliasContract = {
	path: '/me/datos',
	method: 'GET',
	summary: 'Download my data copy.',
	tags: ['auth'],
	guards: [requireSession],
	I: [{ from: 'query', schema: TokenQuery }],
	O: v.looseObject({}),
	outcomes: { 200: 'Copia', 401: 'Sin sesión', 404: 'No encontrada' },
	examples: [{ title: 'descarga copia', answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Shared copy request: checks the password and emits the 24 h link.
 * The endpoint only declares the door; the service owns the copy rules.
 */
export const runExportRequest = async (ctx: Ctx): Promise<{ descarga_url: string; expira_en_secs: number }> => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await requestDataCopy(ctx.user.userId, String(ctx.body['password']));
	return { descarga_url: `/me/datos?token=${out.token}`, expira_en_secs: out.expiresInSecs };
};

/**
 * Ready Hono app answering GET /me/ajustes.
 * Mount it with `app.route('/', readSettings)`.
 */
export const readSettings = defineEndpoint(ReadSettingsContract, async (ctx) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return fetchStoredSettings(ctx.user.userId);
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
	const current = await fetchStoredSettings(ctx.user.userId);
	const next = { ...current, ...patch, avisos: { ...current.avisos, ...((patch as { avisos?: object }).avisos ?? {}) } };
	await orm()
		.insert(userSettings)
		.values({ userId: ctx.user.userId, valores: next as never })
		.onConflictDoUpdate({ target: userSettings.userId, set: { valores: next as never, updatedAt: sql`now()` } });
	return next;
});

/**
 * Ready Hono app answering POST /me/exportar.
 * Mount it with `app.route('/', requestExport)`.
 */
export const requestExport = defineEndpoint(RequestExportContract, async (ctx) => runExportRequest(ctx));

/**
 * Ready Hono app answering GET /me/exportar/:id.
 * Mount it with `app.route('/', downloadExport)`.
 */
export const downloadExport = defineEndpoint(DownloadExportContract, async (ctx, c) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const data = await downloadDataCopy(ctx.user.userId, String(ctx.params['id']));
	c.header('Content-Disposition', 'attachment; filename="mis-datos.json"');
	return data;
});

/**
 * Compat alias answering 308 to POST /me/datos.
 * Mount it with `app.route('/', requestDataAlias)`.
 */
export const requestDataAlias = aliasRedirect(RequestDataAliasContract, '/me/exportar');

/**
 * Ready Hono app answering GET /me/datos.
 * Mount it with `app.route('/', downloadDataAlias)`.
 */
export const downloadDataAlias = defineEndpoint(DownloadDataAliasContract, async (ctx, c) => {
	// El guard ya resolvió la sesión: sin caller esta línea nunca ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const data = await downloadDataCopy(ctx.user.userId, String(ctx.query['token']));
	c.header('Content-Disposition', 'attachment; filename="mis-datos.json"');
	return data;
});
