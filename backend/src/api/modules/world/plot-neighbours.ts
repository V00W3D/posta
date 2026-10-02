// TYPE: Functional
// ROLE: Endpoint GET /world/plots/vecinas (8 neighbour cells).
// RESPONSIBILITY: Declaring its contract and answering via vecinasDe.
// MAIN OPERATION: plotNeighbours is a ready Hono app answering the contract.

import * as v from 'valibot';
import { usuarioOpcional } from '../../../modules/auth/guard.ts';
import { vecinasDe } from '../../../modules/world/service.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const NeighboursQuery = v.object({
	x: v.pipe(v.string(), v.regex(/^-?\d+$/, 'x no es entero')),
	y: v.pipe(v.string(), v.regex(/^-?\d+$/, 'y no es entero'))
});

/**
 * The contract removes all doubt: public neighbours (8 cells around x,y).
 */
export const PlotNeighboursContract = {
	path: '/world/plots/vecinas',
	method: 'GET',
	summary: 'List the 8 neighbour cells around x,y.',
	tags: ['world'],
	guards: [],
	I: [{ from: 'query', schema: NeighboursQuery }],
	O: v.array(v.unknown()),
	outcomes: { 200: 'OK', 400: 'Datos inválidos' },
	examples: [{ title: 'vecinas', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /world/plots/vecinas.
 * Mount it with `app.route('/', plotNeighbours)`.
 */
export const plotNeighbours = defineEndpoint(PlotNeighboursContract, async (ctx, c) => {
	// Visor opcional: mismo esquema plots con PRIV-01 aplicado.
	let viewer: string | null = null;
	try { viewer = (await usuarioOpcional(c))?.userId ?? null; } catch { viewer = null; }
	return vecinasDe(Number(ctx.query['x']), Number(ctx.query['y']), viewer);
});
