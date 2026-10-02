// TYPE: Functional
// ROLE: Endpoint PATCH /me/perfil (bio y nombres en una sola llamada).
// RESPONSIBILITY: Declarar el contrato y persistir cada parte presente con
// drizzle directo, validando con las reglas compartidas.
// MAIN OPERATION: updateProfile is a ready Hono app.

import { eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { chequearBio } from 'posta-shared';
import { orm } from '../../../config/pgsql.ts';
import { userNames, users } from '../../../schema.ts';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { campo400 } from '../../../modules/world/atributos.ts';
import { chequearNombres, nombresDe } from '../../../modules/world/controllers.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/** Bio and/or names in one body: unknown leaves let the shared rules decide. */
const ProfileBody = v.object({
	bio: v.optional(v.unknown()),
	first_name: v.optional(v.unknown()),
	middle_names: v.optional(v.unknown()),
	last_names: v.optional(v.unknown())
});

/**
 * Profile edit: every present key persists, missing keys stay untouched.
 * At least one key must travel; names always come as a full trio.
 */
export const UpdateProfileContract = {
	path: '/me/perfil',
	method: 'PATCH',
	summary: 'Edit my bio and names.',
	tags: ['auth'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'body', schema: ProfileBody }],
	O: v.looseObject({}),
	outcomes: { 200: 'Perfil', 400: 'Datos inválidos', 401: 'Sin sesión' },
	examples: [{ title: 'edita bio', sends: { bio: 'Hola' }, answers: { bio: 'Hola' }, code: 200 }]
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
	const bringsNames = 'first_name' in raw || 'middle_names' in raw || 'last_names' in raw;
	if (!bringsBio && !bringsNames) {
		throw new HTTPException(400, { message: 'Datos inválidos: cuerpo: al menos bio o nombres' });
	}
	const callerId = ctx.user.userId;
	let bio: string | null | undefined;
	if (bringsBio) {
		try {
			bio = chequearBio(raw['bio']);
		} catch (e) {
			campo400(e);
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
			parsed = chequearNombres(raw as { first_name?: unknown; middle_names?: unknown; last_names?: unknown });
		} catch (e) {
			campo400(e);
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
	if (bringsNames) Object.assign(out, names);
	else if (bringsBio) Object.assign(out, await nombresDe(callerId));
	return out;
});
