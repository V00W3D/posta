// TYPE: Functional
// ROLE: Endpoint POST /usuarios/:username/seguir (follow request).
// RESPONSIBILITY: Declaring its own contract and following via the service.
// MAIN OPERATION: followUser is a ready Hono app answering the contract.

import * as v from 'valibot';
import { sql } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { followState } from './bonds-svc.ts';
import { notify, groupKey } from './notifications-svc.ts';
import { vincular } from './ties.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const FollowParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write with follow quota,
 * idempotent (already following answers 200, new follow 201).
 */
export const FollowUserContract = {
	path: '/usuarios/:username/seguir',
	method: 'POST',
	summary: 'Follow a user (or request it when private).',
	tags: ['social'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'params', schema: FollowParams }],
	O: v.unknown(),
	outcomes: {
		200: 'Ya lo seguía',
		201: 'Seguido',
	},
	examples: [{ title: 'sigue', answers: { estado: 'sigue' } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /usuarios/:username/seguir.
 * Mount it with `app.route('/', followUser)`.
 */
export const followUser = defineEndpoint(FollowUserContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const username = String(ctx.params['username']);
	const antes = await followState(ctx.user.userId, username);
	const r = await vincular(ctx.user.userId, username, 'sigue');
	if (r.estado === 'sigue' && antes.estado !== 'sigue') {
		try {
			// El aviso es secundario: el vínculo ya quedó aunque esto falle.
			const f = await orm().select({ id: users.id }).from(users).where(sql`lower(${users.username}) = lower(${username})`).limit(1);
			if (f[0]) await notify({ destinatario: f[0].id, type: 'seguidor_nuevo', actor: ctx.user.userId, agrupaKey: groupKey('seg', f[0].id) });
		} catch { /* el vínculo ya quedó; el aviso es secundario */ }
	}
	const code = antes.estado === 'sigue' || (r.estado === 'pendiente' && antes.estado === 'pendiente') ? 200 : 201;
	// Misma forma que GET vinculo: el frontend lee estado+lazo sin adivinar.
	return { status: code, body: await followState(ctx.user.userId, username) };
});
