// TYPE: Functional
// ROLE: Endpoint GET /plantillas/:categoria (public catalog).
// RESPONSIBILITY: Declaring its own contract and returning the template.
// MAIN OPERATION: getTemplate is a ready Hono app answering the contract.

import * as v from 'valibot';
import { verPlantilla } from '../../../modules/postas/services/plantilla.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public (no guards), answers the category
 * template, cached in public for 5 minutes like the legacy handler did.
 */
export const GetTemplateContract = {
	path: '/plantillas/:categoria',
	method: 'GET',
	summary: 'Show the template of a category.',
	tags: ['catalogs'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ categoria: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.unknown(),
	cache: 'public, max-age=300',
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [{ title: 'sale template', answers: { categoria: 'venta_oferta' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /plantillas/:categoria.
 * Mount it with `app.route('/', getTemplate)`.
 */
export const getTemplate = defineEndpoint(GetTemplateContract, async (ctx) => {
	return verPlantilla(String(ctx.params['categoria']));
});
