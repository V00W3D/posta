// TYPE: Functional
// ROLE: Endpoint POST /posts/:id/guardar (saves a favorite).
// RESPONSIBILITY: Declaring its own contract and saving via the service.
// MAIN OPERATION: savePost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { markSaved } from './post-seen.ts';
import { activePostById } from './feed-rows.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, idempotent (201 new,
 * 200 already saved), invisible or missing posts are 404 without oracle.
 */
export const SavePostContract = {
	path: '/postas/:id/guardar',
	method: 'POST',
	summary: 'Save a posta as favorite.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.looseObject({ guardada: v.boolean() }),
	outcomes: { 200: 'Ya guardada', 201: 'Guardada', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'save favorite', answers: { guardada: true }, code: 201 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /posts/:id/guardar.
 * Mount it with `app.route('/', savePost)`.
 */
export const savePost = defineEndpoint(SavePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const r = await activePostById(String(ctx.params['id']));
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const { canSee } = await import('../../visibility.ts');
	const row = r as unknown as Record<string, string | null>;
	const ok = await canSee(ctx.user.userId, {
		authorId: String(row['author_id']),
		visibilidad: (row['visibilidad'] as string) ?? 'publica',
		grupoId: (row['grupo_id'] as string) ?? null,
		autorVisibilidad: (row['autor_visibilidad'] as string) ?? 'publico',
		grupoVisibilidad: (row['grupo_visibilidad'] as string) ?? 'publico',
		postId: String(ctx.params['id'])
	});
	if (!ok) throw new HTTPException(404, { message: 'No encontrado' });
	const nuevo = await markSaved(ctx.user.userId, String(ctx.params['id']));
	return { status: nuevo ? 201 : 200, body: { guardada: true } };
});
