// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/encuentro (sets the meetup, members only).
// RESPONSIBILITY: Declaring its own contract and setting via the service.
// MAIN OPERATION: setMeetup is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { EncuentroInput } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { fijarEncuentro } from '../../../modules/postas/services/mensajes.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * The contract removes all doubt: session write, members only, answers 201
 * with date+attribute items and a record left in the chat by the service.
 */
export const SetMeetupContract = {
	path: '/postas/:id/encuentro',
	method: 'POST',
	summary: 'Set the meetup of a posta.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: EncuentroInput }
	],
	O: v.unknown(),
	outcomes: {
		201: 'Fijado',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		404: 'No encontrado'
	},
	examples: [
		{
			title: 'plaza meetup',
			sends: { lugar: 'Plaza San Martín', cuando: '2030-05-01T15:00:00.000Z' },
			answers: { id: '0f3b2a1e-...' },
			code: 201
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /postas/:id/encuentro.
 * Mount it with `app.route('/', setMeetup)`.
 */
export const setMeetup = defineEndpoint(SetMeetupContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const out = await fijarEncuentro(
		ctx.user.userId,
		String(ctx.params['id']),
		ctx.body['lugar'] as string,
		ctx.body['cuando'] as string
	);
	return { status: 201, body: out };
});
