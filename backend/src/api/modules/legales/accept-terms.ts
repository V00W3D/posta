// TYPE: Functional
// ROLE: Endpoint POST /me/terminos (saves the current terms acceptance).
// RESPONSIBILITY: Declaring its own contract (route, guards, inputs, codes,
// messages, examples) and stamping the session user with the version.
// MAIN OPERATION: acceptTerms is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { eq } from 'drizzle-orm';
import { orm } from '../../../db.ts';
import { users } from '../../../schema/auth.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { LEGAL_VERSION } from '../../../api/modules/legales/content.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { nowDate } from '../../../time.ts';

/** Both checkboxes must arrive as true: partial acceptance is rejected. */
const AcceptTermsBody = v.object({
	acepta_terminos: v.pipe(
		v.boolean(),
		v.check((b) => b === true, 'acepta_terminos: tenés que aceptar los términos')
	),
	mayor_13: v.pipe(
		v.boolean(),
		v.check((b) => b === true, 'mayor_13: tenés que declarar que tenés 13 años o más')
	)
});

/** Confirmation of the stamped version. */
const AcceptTermsOutput = v.object({ aceptado: v.boolean(), version: v.string() });

/**
 * The contract removes all doubt: session write (origin + session), strict
 * body with both checkboxes, answers the stamped version, only 200 or 4xx.
 */
export const AcceptTermsContract = {
	path: '/me/terminos',
	method: 'POST',
	summary: 'Accept the current terms version for the session user.',
	tags: ['legales'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema: AcceptTermsBody }],
	O: AcceptTermsOutput,
	outcomes: { 200: 'Aceptados', 400: 'Datos inválidos', 401: 'Sin sesión', 403: 'Sin permiso' },
	examples: [
		{
			title: 'acceptance',
			sends: { acepta_terminos: true, mayor_13: true },
			answers: { aceptado: true, version: '1.0.0' },
			code: 200
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /me/terminos.
 * Mount it with `app.route('/', acceptTerms)`.
 */
export const acceptTerms = defineEndpoint(AcceptTermsContract, async (ctx) => {
	// El guard de sesión ya corrió: sin llamador esta línea nunca se ejecuta.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// Drizzle nativo: sella versión vigente + fecha sobre el usuario de la sesión.
	await orm()
		.update(users)
		.set({ termsVersion: LEGAL_VERSION, termsAt: nowDate() })
		.where(eq(users.id, ctx.user.userId));
	return { aceptado: true, version: LEGAL_VERSION };
});
