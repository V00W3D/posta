// TYPE: Functional
// ROLE: Endpoint GET /grupos/:slug (public group card).
// RESPONSIBILITY: Declaring its own contract and reading via the service.
// MAIN OPERATION: getGroup is a ready Hono app answering the contract.

import * as v from 'valibot';
import { grupoPublico } from '../../../modules/grupos/service.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public read (no guards),
 * slug param, 200 with the card or 404.
 */
export const GetGroupContract = {
	path: '/grupos/:slug',
	method: 'GET',
	summary: 'Read the public card of a group.',
	tags: ['grupos'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ slug: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.looseObject({ slug: v.string() }),
	cache: 'public, max-age=60',
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [{ title: 'card pública', answers: { slug: 'vecinos' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /grupos/:slug.
 * Mount it with `app.route('/', getGroup)`.
 */
export const getGroup = defineEndpoint(GetGroupContract, async (ctx) => {
	// Public read: the service throws 404 when the slug does not exist.
	return grupoPublico(String(ctx.params['slug']));
});
