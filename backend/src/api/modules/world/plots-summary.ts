// TYPE: Functional
// ROLE: Endpoint GET /world/plots/resumen (city totals + envelope).
// RESPONSIBILITY: Declaring its contract and answering via resumenCiudad.
// MAIN OPERATION: plotsSummary is a ready Hono app answering the contract.

import * as v from 'valibot';
import { resumenCiudad } from '../../../modules/world/service.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public summary (totals + envelope).
 */
export const PlotsSummaryContract = {
	path: '/world/plots/resumen',
	method: 'GET',
	summary: 'Summarize the city (totals and envelope).',
	tags: ['world'],
	guards: [],
	I: [],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'resumen', answers: { total_parcelas: 0 }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /world/plots/resumen.
 * Mount it with `app.route('/', plotsSummary)`.
 */
export const plotsSummary = defineEndpoint(PlotsSummaryContract, async () => resumenCiudad());
