// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/guardar (saves a favorite).
// RESPONSIBILITY: Declaring its own contract and saving via the service.
// MAIN OPERATION: savePost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { guardarPosta } from '../../../modules/postas/services/guardados.ts';
import { postaActivaPorId } from '../../../modules/postas/services/store.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, idempotent (201 new,
 * 200 already saved), invisible or missing postas are 404 without oracle.
 */
export const SavePostContract = {
	path: '/postas/:id/guardar',
	method: 'POST',
	summary: 'Save a posta as favorite.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.looseObject({ guardada: v.boolean() }),
	outcomes: { 200: 'Ya guardada', 201: 'Guardada', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'save favorite', answers: { guardada: true }, code: 201 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /postas/:id/guardar.
 * Mount it with `app.route('/', savePost)`.
 */
export const savePost = defineEndpoint(SavePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const r = await postaActivaPorId(String(ctx.params['id']));
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const { puedeVer } = await import('../../../modules/privacidad/visibilidad.ts');
	const row = r as unknown as Record<string, string | null>;
	const ok = await puedeVer(ctx.user.userId, {
		authorId: String(row['author_id']),
		visibilidad: (row['visibilidad'] as string) ?? 'publica',
		grupoId: (row['grupo_id'] as string) ?? null,
		autorVisibilidad: (row['autor_visibilidad'] as string) ?? 'publico',
		grupoVisibilidad: (row['grupo_visibilidad'] as string) ?? 'publico'
	});
	if (!ok) throw new HTTPException(404, { message: 'No encontrado' });
	const nuevo = await guardarPosta(ctx.user.userId, String(ctx.params['id']));
	return { status: nuevo ? 201 : 200, body: { guardada: true } };
});
