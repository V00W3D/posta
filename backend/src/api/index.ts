// TYPE: Declarative/Data
// ROLE: The single registry of the new api/* endpoints.
// RESPONSIBILITY: Listing every {contract, app} pair so the main app mounts
// them all and the OpenAPI/Scalar docs generate from the same source.
// DEFINES: apiRoutes (mount all + export contracts).

import type { Env, Hono } from 'hono';
import type { Contract } from './contract.ts';
import { ListCategoriesContract, listCategories } from './modules/postas/list-categories.ts';
import { CreatePostaContract, createPost } from './modules/postas/create-post.ts';

/** Every migrated endpoint: its contract (for docs) and its app (for mount). */
export const apiRoutes: Array<{ contract: Contract; app: Hono }> = [
	{ contract: ListCategoriesContract, app: listCategories },
	{ contract: CreatePostaContract, app: createPost }
];

/** Mounts all api/* endpoints on the main app. Paths come from contracts. */
export const mountApi = <E extends Env>(app: Hono<E>): void => {
	for (const { app: sub } of apiRoutes) app.route('/', sub);
};
