// TYPE: Functional
// ROLE: Endpoints POST /solicitudes/:username/rechazar + POST /me/solicitudes/:username/rechazar.
// RESPONSIBILITY: Declaring both contracts and rejecting via the service.
// MAIN OPERATION: rejectRequest is a ready Hono app.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { rejectFollowRequest } from './follow-requests.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const RejectParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write, idempotent, always 204.
 */
export const RejectRequestContract = {
	path: '/solicitudes/:username/rechazar',
	method: 'POST',
	summary: 'Reject a pending follow request.',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: RejectParams }],
	outcomes: { 204: 'Rechazada' },
	examples: [{ title: 'rechaza', answers: null }]
} satisfies Contract;


/**
 * Ready Hono app answering POST /solicitudes/:username/rechazar.
 * Mount it with `app.route('/', rejectRequest)`.
 */
export const rejectRequest = defineEndpoint(RejectRequestContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await rejectFollowRequest(ctx.user.userId, String(ctx.params['username']));
	return { status: 204 };
});

