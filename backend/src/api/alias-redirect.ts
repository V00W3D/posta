// TYPE: Functional
// ROLE: Compat alias apps answering 308 to the canonical path.
// RESPONSIBILITY: Declare the single aliasRedirect helper; nothing else.
// MAIN OPERATION: aliasRedirect keeps the alias path alive as a redirect.

import { Hono } from 'hono';
import type { Context } from 'hono';
import type { Contract } from './contract.ts';

/** Answers any method on the alias path with a 308 to `to`. Params in `:name` form ride over; same-shape aliases only. */
export const aliasRedirect = (alias: Pick<Contract, 'path'>, to: string): Hono => {
	const app = new Hono();
	app.all(alias.path, (c: Context) => {
		let target = to;
		for (const [k, v] of Object.entries(c.req.param())) target = target.replace(`:${k}`, encodeURIComponent(v));
		const q = new URL(c.req.url).search;
		return c.redirect(`${target}${q}`, 308);
	});
	return app;
};
