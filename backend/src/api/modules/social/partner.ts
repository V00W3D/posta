// TYPE: Functional
// ROLE: Endpoints POST + DELETE /usuarios/:username/pareja (partner handshake).
// RESPONSIBILITY: Declaring both contracts and asking/breaking via the service.
// MAIN OPERATION: askPartner (+ dropPartner) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { UsernameSchema } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { requestPartner as requestPartnerSvc, dropPartner as dropPartnerSvc } from './common.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

const PartnerParams = v.object({ username: UsernameSchema });

/**
 * The contract removes all doubt: session write with follow quota,
 * answers 200 with the tie state (pareja pendiente or accepted).
 */
export const AskPartnerContract = {
	path: '/usuarios/:username/pareja',
	method: 'POST',
	summary: 'Ask a user to be partners (mutual handshake).',
	tags: ['social'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'params', schema: PartnerParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 400: 'Datos inválidos', 401: 'Sin sesión', 404: 'No encontrado', 429: 'Cupo agotado' },
	examples: [{ title: 'pedido', answers: { pareja: 'pendiente' }, code: 200 }]
} satisfies Contract;

/**
 * The contract removes all doubt: session write, deletes both directions,
 * answers 200 with the tie state.
 */
export const DropPartnerContract = {
	path: '/usuarios/:username/pareja',
	method: 'DELETE',
	summary: 'Break the partnership (both directions).',
	tags: ['social'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: PartnerParams }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'ruptura', answers: { pareja: 'nada' }, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /usuarios/:username/pareja.
 * Mount it with `app.route('/', askPartner)`.
 */
export const askPartner = defineEndpoint(AskPartnerContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return requestPartnerSvc(ctx.user.userId, String(ctx.params['username']));
});

/**
 * Ready Hono app answering DELETE /usuarios/:username/pareja.
 * Mount it with `app.route('/', dropPartner)`.
 */
export const dropPartner = defineEndpoint(DropPartnerContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return dropPartnerSvc(ctx.user.userId, String(ctx.params['username']));
});
