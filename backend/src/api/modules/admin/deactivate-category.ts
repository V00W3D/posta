// TYPE: Functional
// ROLE: Endpoint PATCH /admin/categorias/:slug/desactivar (deactivate, admin only).
// RESPONSIBILITY: Declaring its own contract and deactivating via the service.
// MAIN OPERATION: deactivateCategory is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, ipDe, requerirRol } from '../../../modules/auth/guard.ts';
import { desactivarCategoria } from '../../../modules/admin/services/categorias.ts';
import { auditar } from '../../../modules/admin/services/auditoria.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const SlugParams = v.object({ slug: v.pipe(v.string(), v.minLength(1)) });

/**
 * The contract removes all doubt: admin-only write, slug param, deactivates
 * in 200 without deleting its postas.
 */
export const DeactivateCategoryContract = {
	path: '/admin/categorias/:slug/desactivar',
	method: 'PATCH',
	summary: 'Deactivate a category (admin).',
	tags: ['admin'],
	guards: [exigirOrigen, requerirRol('admin')],
	I: [{ from: 'params', schema: SlugParams }],
	O: v.unknown(),
	outcomes: {
		200: 'Desactivada',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrada'
	},
	examples: [{ title: 'desactiva', answers: { slug: 'trueque' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /admin/categorias/:slug/desactivar.
 * Mount it with `app.route('/', deactivateCategory)`.
 */
export const deactivateCategory = defineEndpoint(DeactivateCategoryContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const fila = await desactivarCategoria(String(ctx.params['slug']));
	await auditar(
		ctx.user.userId,
		'categoria_desactivada',
		{ tipo: 'categoria', id: (fila as { slug: string }).slug },
		null,
		ipDe(c)
	);
	return fila;
});
