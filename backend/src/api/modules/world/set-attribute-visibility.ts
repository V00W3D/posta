// TYPE: Functional
// ROLE: Endpoints PATCH /cuenta/atributos/:clave/visibilidad (visibilidad flip).
// RESPONSIBILITY: Declaring both visibility contracts and answering via cambiarVisibilidadAtributo.
// MAIN OPERATION: setAttributeVisibility is a ready Hono app.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';
import { changeAttributeVisibility } from './attributes.ts';

const AttrKeyParams = v.object({ clave: v.pipe(v.string(), v.minLength(1, 'clave: requerida')) });
const AttrVisibleBody = v.object({ visible: v.unknown() });

/**
 * The contract removes all doubt: session write (origin + session), flips only visible.
 */
export const SetAttributeVisibilityContract = {
	path: '/cuenta/atributos/:clave/visibilidad',
	method: 'PATCH',
	summary: 'Change only the visibility flag.',
	tags: ['world'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: AttrKeyParams }, { from: 'body', schema: AttrVisibleBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'visibilidad', sends: { visible: true }, answers: {} }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/atributos/:clave/visibilidad.
 * Mount it with `app.route('/', setAttributeVisibility)`.
 */
export const setAttributeVisibility = defineEndpoint(SetAttributeVisibilityContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	return changeAttributeVisibility(ctx.user.userId, String(ctx.params['clave']), (ctx.body as { visible?: unknown }).visible);
});


