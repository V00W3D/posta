// TYPE: Functional
// ROLE: Endpoint GET /categorias (public catalog).
// RESPONSIBILITY: Listing the active categories with native drizzle.
// MAIN OPERATION: listCategories is a ready Hono app answering the contract.

import { asc, eq } from 'drizzle-orm';
import { ListCategoriesContract } from 'posta-shared';
import { orm } from '../config/pgsql.ts';
import { categorias } from '../schema.ts';
import { defineEndpoint } from './_mount.ts';

/**
 * Ready Hono app answering GET /categorias. Public: no session, no limit.
 * Mount it with `app.route('/', listCategories)`.
 */
export const listCategories = defineEndpoint(ListCategoriesContract, async () => {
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
