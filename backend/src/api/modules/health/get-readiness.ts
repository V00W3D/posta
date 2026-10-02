// TYPE: Functional
// ROLE: Endpoint GET /lista (readiness probe with DB check, no-store).
// RESPONSIBILITY: Declaring its own contract and answering readiness via the service.
// MAIN OPERATION: getReadiness is a ready Hono app answering the contract.

import * as v from 'valibot';
import { estadoReadiness } from '../../../modules/health/services/salud.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public readiness, 200 ok or 503 degraded
 * with the same diagnostic object, no-store so no probe is ever cached.
 */
export const GetReadinessContract = {
	path: '/lista',
	method: 'GET',
	summary: 'Readiness probe (checks the database).',
	tags: ['health'],
	guards: [],
	I: [],
	O: v.unknown(),
	cache: 'no-store',
	outcomes: {
		200: 'OK',
		503: 'Degradado'
	},
	examples: [{ title: 'lista', answers: { status: 'ok' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /lista.
 * Mount it with `app.route('/', getReadiness)`.
 */
export const getReadiness = defineEndpoint(GetReadinessContract, async () => {
	// El servicio decide el código: ok → 200, caída → 503 con el mismo objeto.
	const { status, cuerpo } = await estadoReadiness();
	return { status, body: cuerpo };
});
