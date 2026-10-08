// TYPE: Functional
// ROLE: Endpoint POST /admin/categories (create category, admin only).
// RESPONSIBILITY: Declaring its own contract and creating via the service.
// MAIN OPERATION: createCategory is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, ipOf, requireRole } from '../../middleware/auth.ts';
import { NewCategoryInput } from './users-admin.ts';
import { createCategoryRecord } from './moderation.ts';
import { audit } from './audit.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: admin-only write, body validated
 * with field, 201 with the created row.
 */
export const CreateCategoryContract = {
	path: '/admin/categorias',
	method: 'POST',
	summary: 'Create a category (admin).',
	tags: ['admin'],
	guards: [enforceOrigin, requireRole('admin')],
	I: [{ from: 'body', schema: NewCategoryInput }],
	O: v.unknown(),
	outcomes: {
		201: 'Creada',
	},
	examples: [{ title: 'categoría', sends: { slug: 'trueque', label_es: 'Trueque' }, answers: { slug: 'trueque' } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /admin/categories.
 * Mount it with `app.route('/', createCategory)`.
 */
export const createCategory = defineEndpoint(CreateCategoryContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const row = await createCategoryRecord(ctx.body as never);
	await audit(
		ctx.user.userId,
		'categoria_creada',
		{ tipo: 'categoria', id: (row as { slug: string }).slug },
		null,
		ipOf(c)
	);
	return { status: 201, body: row };
});
