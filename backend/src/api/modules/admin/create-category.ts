// TYPE: Functional
// ROLE: Endpoint POST /admin/categorias (create category, admin only).
// RESPONSIBILITY: Declaring its own contract and creating via the service.
// MAIN OPERATION: createCategory is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, ipDe, requerirRol } from '../../../modules/auth/guard.ts';
import { NuevaCategoriaInput } from '../../../modules/admin/contracts/categorias.ts';
import { crearCategoria } from '../../../modules/admin/services/categorias.ts';
import { auditar } from '../../../modules/admin/services/auditoria.ts';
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
	guards: [exigirOrigen, requerirRol('admin')],
	I: [{ from: 'body', schema: NuevaCategoriaInput }],
	O: v.unknown(),
	outcomes: {
		201: 'Creada',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		409: 'Duplicada'
	},
	examples: [{ title: 'categoría', sends: { slug: 'trueque', label_es: 'Trueque' }, answers: { slug: 'trueque' }, code: 201 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /admin/categorias.
 * Mount it with `app.route('/', createCategory)`.
 */
export const createCategory = defineEndpoint(CreateCategoryContract, async (ctx, c) => {
	// Admin guard ran before: without an admin this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const fila = await crearCategoria(ctx.body as never);
	await auditar(
		ctx.user.userId,
		'categoria_creada',
		{ tipo: 'categoria', id: (fila as { slug: string }).slug },
		null,
		ipDe(c)
	);
	return { status: 201, body: fila };
});
