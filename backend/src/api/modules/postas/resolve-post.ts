// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id/resolver (marks the own posta solved).
// RESPONSIBILITY: Declaring its own contract and resolving via the service.
// MAIN OPERATION: resolvePost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { requerirAutorOPermisoGrupo } from '../../../modules/postas/services/autoria.ts';
import { resolverPosta } from '../../../modules/postas/services/resolver.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, authorship owned by the
 * single guard, an expired posta closes alone with 400.
 */
export const ResolvePostContract = {
	path: '/postas/:id/resolver',
	method: 'PATCH',
	summary: 'Mark the own posta as solved.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion, requerirAutorOPermisoGrupo()],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 403: 'Sin permiso', 404: 'No encontrado' },
	examples: [{ title: 'mark solved', answers: { id: '0f3b2a1e-...' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /postas/:id/resolver.
 * Mount it with `app.route('/', resolvePost)`.
 */
export const resolvePost = defineEndpoint(ResolvePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return resolverPosta(ctx.user.userId, String(ctx.params['id']));
});
