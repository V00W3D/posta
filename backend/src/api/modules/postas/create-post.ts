// TYPE: Functional
// ROLE: Endpoint POST /postas (publishes with the session author).
// RESPONSIBILITY: Declaring its own contract (route, guards, inputs, codes,
// messages, examples) and publishing via the store, with native drizzle
// inside the service. Manual business rules stay in the service on purpose.
// MAIN OPERATION: createPost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { CrearPostaInput } from 'posta-shared';
import { exigirOrigen, requerirSesion } from '../../../modules/auth/guard.ts';
import { limitar } from '../../../modules/auth/services/limites.ts';
import { crearPosta } from '../../../modules/postas/services/store.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * Full body: the shared schema plus the backend-only extras the service
 * validates strictly (price/place/flags/group/visibility). Declared here so
 * nothing arrives through the raw-JSON back door anymore.
 */
const CreatePostaBody = v.object({
	...CrearPostaInput.entries,
	precio: v.optional(v.unknown()),
	lugar: v.optional(v.unknown()),
	flex_price: v.optional(v.unknown()),
	disponible: v.optional(v.unknown()),
	grupo_slug: v.optional(v.string()),
	grupo_id: v.optional(v.string()),
	visibilidad: v.optional(v.unknown())
});

/**
 * The contract removes all doubt: session write (origin + session + quota),
 * idempotent (same key + other body → 422), 201 with Location on success.
 * Business rules (sale needs photo, price shape, group permission) live in
 * the service on purpose: they need judgment, not declaration.
 */
export const CreatePostaContract = {
	path: '/postas',
	method: 'POST',
	summary: 'Publish a posta as the session author.',
	tags: ['postas'],
	guards: [exigirOrigen, requerirSesion, limitar('posta_crear')],
	idempotent: true,
	I: [{ from: 'body', schema: CreatePostaBody }],
	O: v.looseObject({ id: v.string() }),
	codes: [201, 400, 401, 403, 409, 422, 429],
	messages: [
		'Creada',
		'Datos inválidos',
		'Sin sesión',
		'Sin permiso',
		'Duplicada',
		'Idempotency-Key reusada con otro contenido',
		'Cupo agotado'
	],
	examples: [
		{
			title: 'aviso simple',
			sends: { categoria: 'avisos', titulo: 'Bicicleta perdida', cuerpo: 'En la plaza' },
			answers: { id: '0f3b2a1e-...' },
			code: 201
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering POST /postas.
 * Mount it with `app.route('/', createPost)`.
 */
export const createPost = defineEndpoint(CreatePostaContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// The service owns the business rules (validated shapes, zone, group,
	// items, transaction); the endpoint only declares the door and answers.
	// Validated body into the service raw shape: the service revalidates
	// every business rule with 400+field, so this cast only changes the type.
	const out = await crearPosta(ctx.user.userId, ctx.body as unknown as Parameters<typeof crearPosta>[1]);
	return { status: 201, body: out, headers: { Location: `/postas/${String(out['id'])}` } };
});
