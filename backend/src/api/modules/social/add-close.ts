// TYPE: Functional
// ROLE: Endpoints POST /usuarios/:username/cercano + PUT /me/cercanos/:username.
// RESPONSIBILITY: Declaring both contracts and marking close via the service.
// MAIN OPERATION: addClose is a ready Hono app.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { vincular } from './ties.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const CloseParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write with follow quota,
 * answers 200 with the tie state.
 */
export const AddCloseContract = {
	path: '/usuarios/:username/cercano',
	method: 'POST',
	summary: 'Mark a user as close.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'params', schema: CloseParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'cercano', answers: { cercano: true } }]
} satisfies Contract;


/**
 * Ready Hono app answering POST /usuarios/:username/cercano.
 * Mount it with `app.route('/', addClose)`.
 */
export const addClose = defineEndpoint(AddCloseContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return vincular(ctx.user.userId, String(ctx.params['username']), 'cercano');
});

