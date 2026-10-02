// TYPE: Functional
// ROLE: Endpoint PATCH /cuenta/nombres (owner names replace in one transaction).
// RESPONSIBILITY: Declaring its contract and replacing names via drizzle.
// MAIN OPERATION: updateNames is a ready Hono app answering the contract.

import { eq } from 'drizzle-orm';
import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { orm } from '../../../config/pgsql.ts';
import { userNames } from '../../../schema.ts';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { campo400 } from '../../../modules/world/atributos.ts';
import { chequearNombres } from '../../../modules/world/controllers.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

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
