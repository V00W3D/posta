// TYPE: Functional
// ROLE: Endpoint GET /categorias (public catalog).
// RESPONSIBILITY: Listing the active categories with native drizzle.
// MAIN OPERATION: mountListCategories registers the contract; the query selects and answers.

import { asc, eq } from 'drizzle-orm';
import type { Hono } from 'hono';
import { ListCategoriesContract } from 'posta-shared';
import { orm } from '../config/pgsql.ts';
import { categorias } from '../schema.ts';
import { mount } from './_mount.ts';

/**
 * Mounts GET /categorias on the app. Public: no session, no limit.
 * Answers the active categories ordered for the catalog.
 */
export const mountListCategories = (app: Hono): void => {
	mount(app, ListCategoriesContract, async () => {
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
};
