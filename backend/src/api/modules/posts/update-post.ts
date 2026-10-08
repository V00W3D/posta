// TYPE: Functional
// ROLE: Endpoint PATCH /posts/:id (edits the own posta).
// RESPONSIBILITY: Declaring its own contract and editing via the service.
// MAIN OPERATION: updatePost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { EditPostInput } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { requireAuthorOrGroupRole } from './guards.ts';
import { editPost } from './post-write.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, authorship owned by the
 * single guard (foreign is 403), body validated by the shared schema.
 * Q-04: zone/lat/lng se eliminaron; si llegan son 400 (campo desconocido).
 */
const RejectedField = (nombre: string) =>
	v.optional(v.pipe(v.unknown(), v.check((x) => x === undefined, `campo desconocido: ${nombre}`)));

const EditPostBody = v.object({
	...EditPostInput.entries,
	zone: RejectedField('zone'),
	lat: RejectedField('lat'),
	lng: RejectedField('lng')
});

/** Contrato del endpoint PATCH /postas/:id (edita la posta propia). */
export const UpdatePostContract = {
	path: '/postas/:id',
	method: 'PATCH',
	summary: 'Edit the own posta.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, requireAuthorOrGroupRole()],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: EditPostBody }
	],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 403: 'Sin permiso', 404: 'No encontrado' },
	examples: [
		{
			title: 'title fix',
			sends: { titulo: 'Bici encontrada' },
			answers: { id: '0f3b2a1e-...' },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /posts/:id.
 * Mount it with `app.route('/', updatePost)`.
 */
export const updatePost = defineEndpoint(UpdatePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return editPost(ctx.user.userId, String(ctx.params['id']), ctx.body as object);
});
