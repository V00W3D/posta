// TYPE: Functional
// ROLE: Endpoints PATCH/GET /cuenta/foto|bio|nombres (+ /me/foto aliases).
// RESPONSIBILITY: Declaring each profile-field contract and answering via drizzle.
// MAIN OPERATION: updatePhoto (+readPhoto, updateBio, readBio, ...) are ready Hono apps.

import { eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { ErrorCampo, chequearBio, chequearFoto } from 'posta-shared';
import { orm } from '../../../config/pgsql.ts';
import { userNames, users } from '../../../schema.ts';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { campo400 } from '../../../modules/world/atributos.ts';
import { chequearNombres, nombresDe } from '../../../modules/world/controllers.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const PhotoBody = v.object({ foto_url: v.optional(v.unknown(), null) });
const BioBody = v.object({ bio: v.optional(v.unknown(), null) });

type FieldDef = { column: 'fotoUrl' | 'bio'; bodyKey: string; respKey: string; check: (raw: unknown) => string | null };

/** Shared field write: validates, clears on empty, marks own-media usage for photos. */
const runSaveField = async (userId: string, def: FieldDef, raw: unknown): Promise<Record<string, string | null>> => {
	let value: string | null;
	try {
		value = def.check(raw);
	} catch (e) {
		if (e instanceof ErrorCampo) campo400(e);
		throw e;
	}
	await orm().update(users).set({ [def.column]: value } as Partial<typeof users.$inferInsert>).where(eq(users.id, userId));
	if (def.column === 'fotoUrl' && value) {
		const m = /^https?:\/\/[^/]+(\/medios\/[0-9a-f-]{36})/i.exec(value) ?? /^(\/medios\/[0-9a-f-]{36})/i.exec(value);
		if (m) {
			const { marcarUsoMedio } = await import('../../../modules/medios/service.ts');
			await marcarUsoMedio(m[1]!.split('?')[0]!.split('/').pop()!, `perfil:${userId}`);
		}
	}
	return { [def.respKey]: value };
};

/** Shared field read: returns the owner's current value. */
const runReadField = async (userId: string, def: FieldDef): Promise<Record<string, string | null>> => {
	const u = await orm().select({ [def.column]: users[def.column] }).from(users).where(eq(users.id, userId)).limit(1);
	return { [def.respKey]: (u[0] as Record<string, string | null> | undefined)?.[def.column] ?? null };
};

const photoDef: FieldDef = { column: 'fotoUrl', bodyKey: 'foto_url', respKey: 'foto_url', check: chequearFoto };
const bioDef: FieldDef = { column: 'bio', bodyKey: 'bio', respKey: 'bio', check: chequearBio };

/**
 * The contract removes all doubt: session write (origin + session), photo URL or empty (clears).
 */
export const UpdatePhotoContract = {
	path: '/cuenta/foto',
	method: 'PATCH',
	summary: 'Update the owner photo.',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'body', schema: PhotoBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'foto', sends: { foto_url: null }, answers: { foto_url: null }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/foto.
 * Mount it with `app.route('/', updatePhoto)`.
 */
export const updatePhoto = defineEndpoint(UpdatePhotoContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runSaveField(ctx.user.userId, photoDef, (ctx.body as Record<string, unknown>)['foto_url']);
});

/** Same photo write under the canonical /me path. */
export const UpdatePhotoAliasContract = { ...UpdatePhotoContract, path: '/me/foto', summary: 'Update the owner photo (alias).' } satisfies Contract;

/**
 * Ready Hono app answering PATCH /me/foto.
 * Mount it with `app.route('/', updatePhotoAlias)`.
 */
export const updatePhotoAlias = defineEndpoint(UpdatePhotoAliasContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runSaveField(ctx.user.userId, photoDef, (ctx.body as Record<string, unknown>)['foto_url']);
});

/**
 * The contract removes all doubt: session read of the owner photo.
 */
export const ReadPhotoContract = {
	path: '/cuenta/foto',
	method: 'GET',
	summary: 'Read the owner photo.',
	tags: ['world'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'mi foto', answers: { foto_url: null }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/foto.
 * Mount it with `app.route('/', readPhoto)`.
 */
export const readPhoto = defineEndpoint(ReadPhotoContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runReadField(ctx.user.userId, photoDef);
});

/** Same photo read under the canonical /me path. */
export const ReadPhotoAliasContract = { ...ReadPhotoContract, path: '/me/foto', summary: 'Read the owner photo (alias).' } satisfies Contract;

/**
 * Ready Hono app answering GET /me/foto.
 * Mount it with `app.route('/', readPhotoAlias)`.
 */
export const readPhotoAlias = defineEndpoint(ReadPhotoAliasContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runReadField(ctx.user.userId, photoDef);
});

/**
 * The contract removes all doubt: session write (origin + session), bio up to 280 chars (empty clears).
 */
export const UpdateBioContract = {
	path: '/cuenta/bio',
	method: 'PATCH',
	summary: 'Update the owner bio.',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'body', schema: BioBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'bio', sends: { bio: 'Hola' }, answers: { bio: 'Hola' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/bio.
 * Mount it with `app.route('/', updateBio)`.
 */
export const updateBio = defineEndpoint(UpdateBioContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runSaveField(ctx.user.userId, bioDef, (ctx.body as Record<string, unknown>)['bio']);
});

/**
 * The contract removes all doubt: session read of the owner bio.
 */
export const ReadBioContract = {
	path: '/cuenta/bio',
	method: 'GET',
	summary: 'Read the owner bio.',
	tags: ['world'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'mi bio', answers: { bio: null }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/bio.
 * Mount it with `app.route('/', readBio)`.
 */
export const readBio = defineEndpoint(ReadBioContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return runReadField(ctx.user.userId, bioDef);
});

const NamesBody = v.object({
	first_name: v.optional(v.unknown()),
	middle_names: v.optional(v.unknown()),
	last_names: v.optional(v.unknown())
});

/**
 * The contract removes all doubt: session read of the owner names.
 */
export const ReadNamesContract = {
	path: '/cuenta/nombres',
	method: 'GET',
	summary: 'Read the owner names.',
	tags: ['world'],
	guards: [requerirSesion],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión' },
	examples: [{ title: 'mis nombres', answers: { first_name: '' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/nombres.
 * Mount it with `app.route('/', readNames)`.
 */
export const readNames = defineEndpoint(ReadNamesContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return nombresDe(ctx.user.userId);
});

/**
 * The contract removes all doubt: session write (origin + session), replaces names in one transaction.
 */
export const UpdateNamesContract = {
	path: '/cuenta/nombres',
	method: 'PATCH',
	summary: 'Replace the owner names.',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'body', schema: NamesBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'nombres', sends: { first_name: 'Juan', last_names: ['Pérez'] }, answers: { first_name: 'Juan' }, code: 200 }]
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
		n = chequearNombres(ctx.body as Record<string, unknown>);
	} catch (e) {
		campo400(e);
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
