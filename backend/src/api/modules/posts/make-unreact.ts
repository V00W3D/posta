// TYPE: Functional
// ROLE: Fábrica de endpoints DELETE reaccion/:emoji (posta y mensaje).
// RESPONSIBILITY: Declarar una vez el contrato de quitar reacción; cada caso
// aporta ruta, resumen y servicio. Los módulos finos re-exportan sus nombres.
// MAIN OPERATION: makeUnreact arma Contract + app Hono con sesión y 204.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

type UnreactSpec = {
	path: string;
	summary: string;
	remove: (userId: string, id: string, emoji: string) => Promise<unknown>;
};

/** Arma contrato + app de quitar reacción (spec: ruta, resumen, servicio). */
export const makeUnreact = (spec: UnreactSpec): { Contract: Contract; app: ReturnType<typeof defineEndpoint> } => {
	const Contract: Contract = {
		path: spec.path,
		method: 'DELETE',
		summary: spec.summary,
		tags: ['posts'],
		guards: [enforceOrigin, requireSession],
		I: [
			{
				from: 'params',
				schema: v.object({ id: v.pipe(v.string(), v.uuid()), emoji: v.pipe(v.string(), v.minLength(1)) })
			}
		],
		outcomes: { 204: 'Quitada', 401: 'Sin sesión', 404: 'No encontrado' },
		examples: [{ title: 'remove reaction', answers: null, code: 204 }]
	};
	const app = defineEndpoint(Contract, async (ctx) => {
		// Session guard ran before: without a caller this line never executes.
		if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		await spec.remove(ctx.user.userId, String(ctx.params['id']), String(ctx.params['emoji']));
		return { status: 204 };
	});
	return { Contract, app };
};
