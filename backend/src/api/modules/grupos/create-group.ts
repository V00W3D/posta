// TYPE: Functional
// ROLE: Endpoint POST /grupos (creates a group with its own plot).
// RESPONSIBILITY: Declaring its own contract and creating via the service.
// MAIN OPERATION: createGroup is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { crearGrupo } from '../../../modules/grupos/service.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * idempotent creation, 201 with the slug on success.
 */
export const CreateGroupContract = {
	path: '/grupos',
	method: 'POST',
	summary: 'Create a group with its own plot.',
	tags: ['grupos'],
	guards: [exigirOrigen, requerirSesion],
	idempotent: true,
	I: [{ from: 'body', schema: v.object({ slug: v.string(), nombre: v.string(), bio: v.optional(v.unknown()), foto_url: v.optional(v.unknown()), tipo: v.optional(v.unknown()), visibilidad: v.optional(v.unknown(), undefined) }) }],
	O: v.looseObject({ slug: v.string() }),
	outcomes: { 201: 'Creado', 400: 'Datos inválidos', 401: 'Sin sesión', 409: 'Slug en uso', 422: 'Idempotency-Key reusada con otro contenido' },
	examples: [{ title: 'grupo vecinal', sends: { slug: 'vecinos', nombre: 'Vecinos' }, answers: { slug: 'vecinos' }, code: 201 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /grupos.
 * Mount it with `app.route('/', createGroup)`.
 */
export const createGroup = defineEndpoint(CreateGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await crearGrupo(ctx.user.userId, ctx.body as { slug: string; nombre: string; bio?: string; foto_url?: string; tipo?: string });
	return { status: 201, body: out };
});
