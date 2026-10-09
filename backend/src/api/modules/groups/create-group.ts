// TYPE: Functional
// ROLE: Endpoint POST /groups (creates a group with its own plot).
// RESPONSIBILITY: Declaring its own contract and creating via the service.
// MAIN OPERATION: createGroup is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { createGroupRecord } from './group-crud.ts';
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
	tags: ['groups'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: v.object({ slug: v.string(), nombre: v.string(), bio: v.optional(v.unknown()), foto_url: v.optional(v.unknown()), tipo: v.optional(v.unknown()), visibilidad: v.optional(v.unknown(), undefined) }) }],
	O: v.looseObject({ slug: v.string() }),
	outcomes: { 201: 'Creado', 409: 'Slug en uso' },
	examples: [{ title: 'grupo de intereses', sends: { slug: 'club-de-lectura', nombre: 'Club de lectura' }, answers: { slug: 'club-de-lectura' } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /groups.
 * Mount it with `app.route('/', createGroup)`.
 */
export const createGroup = defineEndpoint(CreateGroupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await createGroupRecord(ctx.user.userId, ctx.body as { slug: string; nombre: string; bio?: string; foto_url?: string; tipo?: string });
	return { status: 201, body: out };
});
