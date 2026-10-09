// TYPE: Functional
// ROLE: Endpoint GET /plantillas/:canal (public catalog).
// RESPONSIBILITY: Declaring its own contract and returning the template.
// MAIN OPERATION: getTemplate is a ready Hono app answering the contract.

import * as v from 'valibot';
import { viewTemplate } from './templates.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public (no guards), answers the channel
 * template, cached in public for 5 minutes like the legacy handler did.
 */
export const GetTemplateContract = {
	path: '/plantillas/:canal',
	method: 'GET',
	summary: 'Show the template of a channel.',
	tags: ['catalogs'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ canal: v.pipe(v.string(), v.minLength(1)) }) }],
	O: v.unknown(),
	cache: 'public, max-age=300',
	outcomes: { 200: 'OK' },
	examples: [{ title: 'market template', answers: { canal: 'mercado' } }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /plantillas/:canal.
 * Mount it with `app.route('/', getTemplate)`.
 */
export const getTemplate = defineEndpoint(GetTemplateContract, async (ctx) => {
	return viewTemplate(String(ctx.params['canal']));
});
