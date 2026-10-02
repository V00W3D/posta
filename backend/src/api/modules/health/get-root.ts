// TYPE: Functional
// ROLE: Endpoint GET / (liveness probe, plain object, no-store).
// RESPONSIBILITY: Declaring its own contract and answering liveness via the service.
// MAIN OPERATION: getRoot is a ready Hono app answering the contract.

import * as v from 'valibot';
import { estadoLiveness } from '../../../modules/health/services/salud.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: public liveness, no DB touch, no-store.
 */
export const GetRootContract = {
	path: '/',
	method: 'GET',
	summary: 'Liveness probe (process alive).',
	tags: ['health'],
	guards: [],
	I: [],
	O: v.unknown(),
	cache: 'no-store',
	outcomes: { 200: 'OK' },
	examples: [{ title: 'vivo', answers: { status: 'ok' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /.
 * Mount it with `app.route('/', getRoot)`.
 */
export const getRoot = defineEndpoint(GetRootContract, async () => {
	// Liveness puro: el servicio nunca toca la base, siempre 200.
	// Forma explícita a propósito: el cuerpo trae clave `status` ('ok') y el
	// mount la confundiría con su forma {status, body} si se devuelve plano.
	const { cuerpo } = estadoLiveness();
	return { status: 200, body: cuerpo };
});
