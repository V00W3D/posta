// TYPE: Functional
// ROLE: Endpoint DELETE /posts/:id (archives the own posta, soft delete).
// RESPONSIBILITY: Declaring its own contract and archiving via the service.
// MAIN OPERATION: deletePost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { requireAuthorOrGroupRole } from './guards.ts';
import { deletePostRow } from './post-write.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, authorship owned by the
 * single guard, soft delete answering 200 idempotent (retry also 200).
 */
export const DeletePostContract = {
	path: '/postas/:id',
	method: 'DELETE',
	summary: 'Archive the own posta.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, requireAuthorOrGroupRole()],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.looseObject({ ok: v.boolean() }),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Sin permiso', 404: 'No encontrado' },
	examples: [{ title: 'archive mine', answers: { ok: true }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /posts/:id.
 * Mount it with `app.route('/', deletePost)`.
 */
export const deletePost = defineEndpoint(DeletePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await deletePostRow(ctx.user.userId, String(ctx.params['id']));
	return { ok: true };
});
