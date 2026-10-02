// TYPE: Functional
// ROLE: Endpoint PUT /me/tienda (company store data).
// RESPONSIBILITY: Declaring its contract and saving via the store service.
// MAIN OPERATION: updateStore is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write (origin + session),
 * company accounts only (persona → 403 from the service).
 */
export const UpdateStoreContract = {
	path: '/me/tienda',
	method: 'PUT',
	summary: 'Save the company store data.',
	tags: ['world'],
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'body', schema: v.record(v.string(), v.unknown()) }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 403: 'Prohibido' },
	examples: [{ title: 'tienda', sends: { rubro: 'pan' }, answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PUT /me/tienda.
 * Mount it with `app.route('/', updateStore)`.
 */
export const updateStore = defineEndpoint(UpdateStoreContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// La regla empresa-vs-persona vive en el servicio a propósito: requiere juicio, no declaración.
	const { guardarTienda } = await import('../../../modules/world/tienda.ts');
	return guardarTienda(ctx.user.userId, ctx.body as Record<string, unknown>);
});
