// TYPE: Functional
// ROLE: Endpoint DELETE /postas/:id/adherir/:tipo (leaves a join).
// RESPONSIBILITY: Declaring its own contract and leaving via the service.
// MAIN OPERATION: leaveJoin is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { quitarAdhesion } from '../../../modules/postas/services/adhesiones.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, always 204 idempotent,
 * malformed ids are 404 without oracle.
 */
export const LeaveJoinContract = {
	path: '/postas/:id/adherir/:tipo',
	method: 'DELETE',
	summary: 'Leave a posta join.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion],
	I: [
		{
			from: 'params',
			schema: v.object({ id: v.pipe(v.string(), v.uuid()), tipo: v.pipe(v.string(), v.minLength(1)) })
		}
	],
	outcomes: { 204: 'Quitada', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'leave join', answers: null, code: 204 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /postas/:id/adherir/:tipo.
 * Mount it with `app.route('/', leaveJoin)`.
 */
export const leaveJoin = defineEndpoint(LeaveJoinContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await quitarAdhesion(ctx.user.userId, String(ctx.params['id']), String(ctx.params['tipo']));
	return { status: 204 };
});
