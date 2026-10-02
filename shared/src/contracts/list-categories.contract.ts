// TYPE: Contract
// ROLE: Contract of the public catalog endpoint GET /categorias.
// RESPONSIBILITY: Declaring route, access, I/O, codes, messages and examples
// so `mount` can run it with zero boilerplate.
// DEFINED: CategoryOutput, ListCategoriesContract.

import * as v from 'valibot';
import type { Contract } from '../contracts.ts';

/** A single catalog category as returned by the GET. */
export const CategoryOutput = v.object({
	slug: v.string(),
	label_es: v.string(),
	accent_hex: v.string(),
	icon: v.string(),
	active: v.boolean()
});

/** Public catalog: anyone can read it, cached for 5 minutes. */
export const ListCategoriesContract = {
	path: '/categorias',
	method: 'GET',
	access: 'public',
	cache: 'public, max-age=300',
	I: {},
	O: v.array(CategoryOutput),
	codes: [200],
	messages: ['OK'],
	examples: [
		{
			title: 'catalog with the 7 categories',
			answers: [{ slug: 'lugares', label_es: 'Lugares', accent_hex: '#2f6fed', icon: 'map-pin', active: true }],
			code: 200
		}
	]
} satisfies Contract;
