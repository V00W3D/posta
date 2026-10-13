// TYPE: Functional
// ROLE: Endpoints GET/PATCH del perfil propio.
import { checkBio } from '../../../contracts/index.ts';
import { orm } from '../../../db.ts';
import { userNames, users } from '../../../schema/auth.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { field400 } from '../world/attributes.ts';
import { checkNames, namesOf, photoDef, publicProfileOf, runSaveField } from '../world/profile.ts';
import { and, eq } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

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
