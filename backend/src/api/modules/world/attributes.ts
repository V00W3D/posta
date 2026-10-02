// TYPE: Functional
// ROLE: Endpoints of owner/public attributes + public profile (+ /users alias).
// RESPONSIBILITY: Declaring each attribute contract and answering via atributos.ts/service.
// MAIN OPERATION: listOwnAttributes (+replaceAttributes, upsertAttribute, ...) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { ErrorCampo, UsernameSchema } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { usuarioOpcional } from '../../../modules/auth/guard.ts';
import {
	atributosPropios, atributosPublicos, campo400, guardarAtributo, quitarAtributo, reemplazarAtributos
} from '../../../modules/world/atributos.ts';
import { perfilPublicoDe } from '../../../modules/world/service.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const UsernameParams = v.object({ username: UsernameSchema });
const AttrSetBody = v.object({ atributos: v.array(v.unknown()) });
const AttrOneBody = v.object({ valor: v.unknown(), visible: v.optional(v.unknown()) });
const AttrKeyParams = v.object({ clave: v.pipe(v.string(), v.minLength(1, 'clave: requerida')) });
const AttrVisibleBody = v.object({ visible: v.unknown() });

/**
 * The contract removes all doubt: session read of the owner set (all, incl. private).
 */
export const ListOwnAttributesContract = {
	path: '/cuenta/atributos',
	method: 'GET',
	summary: 'List the owner attribute set.',
	tags: ['world'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'propios', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/atributos.
 * Mount it with `app.route('/', listOwnAttributes)`.
 */
export const listOwnAttributes = defineEndpoint(ListOwnAttributesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return atributosPropios(ctx.user.userId);
});

/**
 * The contract removes all doubt: session write (origin + session), replaces the whole set.
 */
export const ReplaceAttributesContract = {
	path: '/cuenta/atributos',
	method: 'PUT',
	summary: 'Replace the owner attribute set.',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'body', schema: AttrSetBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'reemplazo', sends: { atributos: [] }, answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PUT /cuenta/atributos.
 * Mount it with `app.route('/', replaceAttributes)`.
 */
export const replaceAttributes = defineEndpoint(ReplaceAttributesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { chequearAtributosSet } = await import('posta-shared');
	let items;
	try {
		items = chequearAtributosSet((ctx.body as { atributos: unknown[] }).atributos);
	} catch (e) {
		if (e instanceof ErrorCampo) throw new HTTPException(400, { message: `Datos inválidos: ${e.campo}: ${e.message}` });
		throw e;
	}
	return reemplazarAtributos(ctx.user.userId, items);
});

/** Shared upsert: creates or updates one owner pair. */
const runUpsert = async (userId: string, key: string, body: Record<string, unknown>): Promise<unknown> =>
	guardarAtributo(userId, key, body as { valor?: unknown; visible?: unknown });

/**
 * The contract removes all doubt: session write (origin + session), upserts one pair.
 */
export const UpsertAttributeContract = {
	path: '/cuenta/atributos/:clave',
	method: 'PUT',
	summary: 'Upsert one owner attribute.',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: AttrKeyParams }, { from: 'body', schema: AttrOneBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'par', sends: { valor: 'x' }, answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PUT /cuenta/atributos/:clave.
 * Mount it with `app.route('/', upsertAttribute)`.
 */
export const upsertAttribute = defineEndpoint(UpsertAttributeContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runUpsert(ctx.user.userId, String(ctx.params['clave']), ctx.body);
});

/** Same upsert under the canonical /me path. */
export const UpsertAttributeAliasContract = { ...UpsertAttributeContract, path: '/me/atributos/:clave', summary: 'Upsert one owner attribute (alias).' } satisfies Contract;

/**
 * Ready Hono app answering PUT /me/atributos/:clave.
 * Mount it with `app.route('/', upsertAttributeAlias)`.
 */
export const upsertAttributeAlias = defineEndpoint(UpsertAttributeAliasContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runUpsert(ctx.user.userId, String(ctx.params['clave']), ctx.body);
});

/**
 * The contract removes all doubt: session write (origin + session), idempotent delete.
 */
export const DeleteAttributeContract = {
	path: '/cuenta/atributos/:clave',
	method: 'DELETE',
	summary: 'Delete one owner attribute (idempotent).',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: AttrKeyParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'baja', answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /cuenta/atributos/:clave.
 * Mount it with `app.route('/', deleteAttribute)`.
 */
export const deleteAttribute = defineEndpoint(DeleteAttributeContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return quitarAtributo(ctx.user.userId, String(ctx.params['clave']));
});

/** Same delete under the canonical /me path. */
export const DeleteAttributeAliasContract = { ...DeleteAttributeContract, path: '/me/atributos/:clave', summary: 'Delete one owner attribute (alias).' } satisfies Contract;

/**
 * Ready Hono app answering DELETE /me/atributos/:clave.
 * Mount it with `app.route('/', deleteAttributeAlias)`.
 */
export const deleteAttributeAlias = defineEndpoint(DeleteAttributeAliasContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return quitarAtributo(ctx.user.userId, String(ctx.params['clave']));
});

/**
 * The contract removes all doubt: session write (origin + session), flips only visible.
 */
export const SetAttributeVisibilityContract = {
	path: '/cuenta/atributos/:clave/visibilidad',
	method: 'PATCH',
	summary: 'Change only the visibility flag.',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: AttrKeyParams }, { from: 'body', schema: AttrVisibleBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'visibilidad', sends: { visible: true }, answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/atributos/:clave/visibilidad.
 * Mount it with `app.route('/', setAttributeVisibility)`.
 */
export const setAttributeVisibility = defineEndpoint(SetAttributeVisibilityContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { cambiarVisibilidadAtributo } = await import('../../../modules/world/atributos.ts');
	return cambiarVisibilidadAtributo(ctx.user.userId, String(ctx.params['clave']), (ctx.body as { visible?: unknown }).visible);
});

/** Same visibility flip under the canonical /me path. */
export const SetAttributeVisibilityAliasContract = { ...SetAttributeVisibilityContract, path: '/me/atributos/:clave/visibilidad', summary: 'Change only the visibility flag (alias).' } satisfies Contract;

/**
 * Ready Hono app answering PATCH /me/atributos/:clave/visibilidad.
 * Mount it with `app.route('/', setAttributeVisibilityAlias)`.
 */
export const setAttributeVisibilityAlias = defineEndpoint(SetAttributeVisibilityAliasContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { cambiarVisibilidadAtributo } = await import('../../../modules/world/atributos.ts');
	return cambiarVisibilidadAtributo(ctx.user.userId, String(ctx.params['clave']), (ctx.body as { visible?: unknown }).visible);
});

/**
 * The contract removes all doubt: public visible-only set.
 */
export const ListPublicAttributesContract = {
	path: '/usuarios/:username/atributos',
	method: 'GET',
	summary: 'List the public attributes of a user.',
	tags: ['world'],
	guards: [],
	I: [{ from: 'params', schema: UsernameParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'públicos', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/atributos.
 * Mount it with `app.route('/', listPublicAttributes)`.
 */
export const listPublicAttributes = defineEndpoint(ListPublicAttributesContract, async (ctx) => atributosPublicos(String(ctx.params['username'])));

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
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [{ title: 'perfil', answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/perfil.
 * Mount it with `app.route('/', getPublicProfile)`.
 */
export const getPublicProfile = defineEndpoint(GetPublicProfileContract, async (ctx, c) => {
	let viewer: string | null = null;
	try { viewer = (await usuarioOpcional(c))?.userId ?? null; } catch { viewer = null; }
	return perfilPublicoDe(String(ctx.params['username']), viewer);
});

/** Same profile under the canonical /users path. */
export const GetPublicProfileAliasContract = { ...GetPublicProfileContract, path: '/users/:username', summary: 'Read the public profile of a user (alias).' } satisfies Contract;

/**
 * Ready Hono app answering GET /users/:username.
 * Mount it with `app.route('/', getPublicProfileAlias)`.
 */
export const getPublicProfileAlias = defineEndpoint(GetPublicProfileAliasContract, async (ctx, c) => {
	let viewer: string | null = null;
	try { viewer = (await usuarioOpcional(c))?.userId ?? null; } catch { viewer = null; }
	return perfilPublicoDe(String(ctx.params['username']), viewer);
});
