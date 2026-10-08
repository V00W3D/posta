// TYPE: Functional
// ROLE: Fábrica de endpoints POST aceptar/rechazar miembro (C1).
// RESPONSIBILITY: Declarar una vez el contrato de decisión sobre solicitud;
// cada caso aporta ruta, resumen y servicio. Los módulos finos re-exportan.
// MAIN OPERATION: makeMemberDecision arma Contract + app Hono con sesión y 200.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { groupContext } from './group-context.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { SlugParam } from '../../../contracts/index.ts';

type MemberDecisionSpec = {
	path: string;
	summary: string;
	exampleTitle: string;
	decide: (groupId: string, userId: string, username: string | undefined, allowed: boolean) => Promise<unknown>;
};

/** Arma contrato + app de decisión sobre solicitud (spec: ruta, resumen, servicio). */
export const makeMemberDecision = (spec: MemberDecisionSpec): { Contract: Contract; app: ReturnType<typeof defineEndpoint> } => {
	const Contract: Contract = {
		path: spec.path,
		method: 'POST',
		summary: spec.summary,
		tags: ['groups'],
		guards: [enforceOrigin, requireSession],
		I: [
			{ from: 'params', schema: v.object({ slug: SlugParam }) },
			{ from: 'body', schema: v.object({ username: v.optional(v.pipe(v.string(), v.minLength(1))) }) }
		],
		O: v.looseObject({ ok: v.boolean() }),
		outcomes: { 200: 'OK', 401: 'Sin sesión', 403: 'Prohibido', 404: 'No encontrado' },
		examples: [{ title: spec.exampleTitle, sends: {}, answers: { ok: true }, code: 200 }]
	};
	const app = defineEndpoint(Contract, async (ctx) => {
		// Session guard ran before: without a caller this line never executes.
		if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
		const { groupId, admin, isManager } = await groupContext(String(ctx.params['slug']), ctx.user.userId);
		const username = (ctx.body['username'] as string | undefined)?.trim() || undefined;
		await spec.decide(groupId, ctx.user.userId, username, isManager || admin);
		return { ok: true };
	});
	return { Contract, app };
};
