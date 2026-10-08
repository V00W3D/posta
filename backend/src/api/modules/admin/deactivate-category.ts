// TYPE: Functional
// ROLE: Endpoint PATCH /admin/categories/:slug/desactivar (deactivate, admin only).
// RESPONSIBILITY: Declaring its own contract and deactivating via the service.
// MAIN OPERATION: deactivateCategory is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, ipOf, requireRole } from '../../middleware/auth.ts';
import { deactivateCategoryRecord } from './moderation.ts';
import { audit } from './audit.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { SlugParam } from '../../../contracts/index.ts';

const SlugParams = v.object({ slug: SlugParam });

/**
 * The contract removes all doubt: admin-only write, slug param, deactivates
 * in 200 without deleting its posts.
 */
export const DeactivateCategoryContract = {
	path: '/admin/categorias/:slug/desactivar',
	method: 'PATCH',
	summary: 'Deactivate a category (admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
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
 * Ready Hono app answering PATCH /admin/categories/:slug/desactivar.
 * Mount it with `app.route('/', deactivateCategory)`.
 */
export const deactivateCategory = defineEndpoint(DeactivateCategoryContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const row = await deactivateCategoryRecord(String(ctx.params['slug']));
	await audit(
		ctx.user.userId,
		'categoria_desactivada',
		{ tipo: 'categoria', id: (row as { slug: string }).slug },
		null,
		ipOf(c)
	);
	return row;
});
