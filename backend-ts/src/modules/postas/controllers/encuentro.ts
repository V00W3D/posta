// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/encuentro (fija encuentro, solo participantes).
// RESPONSIBILITY: Fijar con items date+attribute y constancia en el chat (201).
// MAIN OPERATION: encuentroHandler fija el encuentro (la ruta la pone routes.ts).

import type { Context } from 'hono';
import * as v from 'valibot';
import { usuarioDe } from '../../auth/guard.ts';
import { EncuentroInput } from '../contracts/mensajes.ts';
import { fijarEncuentro } from '../services/mensajes.ts';

// Fija el encuentro (solo participantes): items date+attribute y constancia en el chat; 201.
export async function encuentroHandler(c: Context): Promise<Response> {
	const me = usuarioDe(c);
	const input = c.req.valid('json' as never) as v.InferOutput<typeof EncuentroInput>;
	return c.json(
		await fijarEncuentro(me.userId, c.req.param('id') as string, input.lugar, input.cuando),
		201
	);
}
