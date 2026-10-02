// TYPE: Functional
// ROLE: Endpoint GET /usuarios/:username/atributos (public visible-only set).
// RESPONSIBILITY: Declaring its contract and answering via atributosPublicos.
// MAIN OPERATION: listPublicAttributes is a ready Hono app answering the contract.

import * as v from 'valibot';
import { UsernameSchema } from 'posta-shared';
import { atributosPublicos } from '../../../modules/world/atributos.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const UsernameParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: public visible-only set.
 */
export const ListPublicAttributesContract = {
	path: '/usuarios/:username/atributos',
	method: 'GET',
	summary: 'List the public attributes of a user.',
	tags: ['world'],
	guards: [],
	I: [{ from: 'params', schema: UsernameParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'públicos', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /usuarios/:username/atributos.
 * Mount it with `app.route('/', listPublicAttributes)`.
 */
export const listPublicAttributes = defineEndpoint(ListPublicAttributesContract, async (ctx) => atributosPublicos(String(ctx.params['username'])));
