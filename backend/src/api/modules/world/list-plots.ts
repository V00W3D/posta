// TYPE: Functional
// ROLE: Endpoint GET /world/plots (full city or by rectangle).
// RESPONSIBILITY: Declaring its contract and answering via runPlots.
// MAIN OPERATION: plots is a ready Hono app answering the contract.

import * as v from 'valibot';
import { BUSQUEDA_LIMITS } from 'posta-shared';
import { usuarioOpcional } from '../../../modules/auth/guard.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { runPlots } from './common.ts';

const PlotsQuery = v.object({
	x0: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'x0 no es entero')), undefined),
	y0: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'y0 no es entero')), undefined),
	x1: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'x1 no es entero')), undefined),
	y1: v.optional(v.pipe(v.string(), v.regex(/^-?\d+$/, 'y1 no es entero')), undefined),
	q: v.optional(v.pipe(v.string(), v.maxLength(BUSQUEDA_LIMITS.q.max, 'q: hasta 80 caracteres')), undefined)
});

/**
 * The contract removes all doubt: public city, optional rectangle,
 * cached 30s like the legacy handler.
 */
export const PlotsContract = {
	path: '/world/plots',
	method: 'GET',
	summary: 'List the city plots (full or by rectangle).',
	tags: ['world'],
	guards: [],
	I: [{ from: 'query', schema: PlotsQuery }],
	O: v.array(v.unknown()),
	cache: 'public, max-age=30',
	outcomes: { 200: 'OK', 400: 'Datos inválidos' },
	examples: [{ title: 'ciudad', answers: [], code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /world/plots.
 * Mount it with `app.route('/', plots)`.
 */
export const plots = defineEndpoint(PlotsContract, async (ctx, c) => {
	// Visor opcional: la ciudad es pública, el servicio filtra bloqueados si lo conoce.
	let viewer: string | null = null;
	try { viewer = (await usuarioOpcional(c))?.userId ?? null; } catch { viewer = null; }
	return runPlots(ctx.query as Record<string, string | undefined>, viewer);
});
