// TYPE: Functional
// ROLE: Endpoint GET /categorias (public catalog).
// RESPONSIBILITY: Declaring its own contract (route, guards, inputs, codes,
// messages, examples) and listing the active categories with native drizzle.
// MAIN OPERATION: listCategories is a ready Hono app answering the contract.

import * as v from 'valibot';
import { asc, eq } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { categorias } from '../../../schema.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/** A single catalog category as returned by the GET. */
const CategoryOutput = v.object({
	slug: v.string(),
	label_es: v.string(),
	accent_hex: v.string(),
	icon: v.string(),
	active: v.boolean()
});

/**
 * The contract removes all doubt: public (no guards at all), nothing enters
 * (empty I), answers a category array, only 200 is possible.
 */
export const ListCategoriesContract = {
	path: '/categorias',
	method: 'GET',
	summary: 'List the active categories of the catalog.',
	tags: ['catalogs'],
	guards: [],
	I: [],
	O: v.array(CategoryOutput),
	cache: 'public, max-age=300',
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

/**
 * Ready Hono app answering GET /categorias.
 * Mount it with `app.route('/', listCategories)`.
 */
export const listCategories = defineEndpoint(ListCategoriesContract, async () => {
	// Native drizzle: one select, active only, catalog order. No service layer.
	return orm()
		.select({
			slug: categorias.slug,
			label_es: categorias.labelEs,
			accent_hex: categorias.accentHex,
			icon: categorias.icon,
			active: categorias.active
		})
		.from(categorias)
		.where(eq(categorias.active, true))
		.orderBy(asc(categorias.sortOrder), asc(categorias.slug));
});
