// TYPE: Functional
// ROLE: Endpoints PATCH /cuenta/atributos/:clave/visibilidad + alias /me/... (visibility flip).
// RESPONSIBILITY: Declaring both visibility contracts and answering via cambiarVisibilidadAtributo.
// MAIN OPERATION: setAttributeVisibility (+setAttributeVisibilityAlias) are ready Hono apps.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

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
	guards: [exigirOrigen, requerirSesion],
	I: [{ from: 'params', schema: AttrKeyParams }, { from: 'body', schema: AttrVisibleBody }],
	O: v.unknown(),
	outcomes: { 200: 'OK', 401: 'Sin sesión', 404: 'No encontrado' },
	examples: [{ title: 'visibilidad', sends: { visible: true }, answers: {}, code: 200 }]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /cuenta/atributos/:clave/visibilidad.
 * Mount it with `app.route('/', setAttributeVisibility)`.
 */
export const setAttributeVisibility = defineEndpoint(SetAttributeVisibilityContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { cambiarVisibilidadAtributo } = await import('../../../modules/world/atributos.ts');
	return cambiarVisibilidadAtributo(ctx.user.userId, String(ctx.params['clave']), (ctx.body as { visible?: unknown }).visible);
});

/** Same visibility flip under the canonical /me path. */
export const SetAttributeVisibilityAliasContract = { ...SetAttributeVisibilityContract, path: '/me/atributos/:clave/visibilidad', summary: 'Change only the visibility flag (alias).' } satisfies Contract;

/**
 * Ready Hono app answering PATCH /me/atributos/:clave/visibilidad.
 * Mount it with `app.route('/', setAttributeVisibilityAlias)`.
 */
export const setAttributeVisibilityAlias = defineEndpoint(SetAttributeVisibilityAliasContract, async (ctx) => {
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const { cambiarVisibilidadAtributo } = await import('../../../modules/world/atributos.ts');
	return cambiarVisibilidadAtributo(ctx.user.userId, String(ctx.params['clave']), (ctx.body as { visible?: unknown }).visible);
});
