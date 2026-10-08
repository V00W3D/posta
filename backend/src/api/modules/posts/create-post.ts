// TYPE: Functional
// ROLE: Endpoint POST /posts (publishes with the session author).
// RESPONSIBILITY: Declaring its own contract (route, guards, inputs, codes,
// messages, examples) and publishing via the store, with native drizzle
// inside the service. Manual business rules stay in the service on purpose.
// MAIN OPERATION: createPost is a ready Hono app answering the contract.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { CreatePostInput } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { createPostRow } from './post-write.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/**
 * Full body: the shared schema plus the backend-only extras the service
 * validates strictly (price/place/flags/group/visibility). Declared here so
 * nothing arrives through the raw-JSON back door anymore.
 * Q-04: zone/lat/lng se eliminaron; si llegan son 400 (campo desconocido).
 */
const RejectedField = (nombre: string) =>
	v.optional(v.pipe(v.unknown(), v.check((x) => x === undefined, `campo desconocido: ${nombre}`)));

const CreatePostBody = v.object({
	...CreatePostInput.entries,
	zone: RejectedField('zone'),
	lat: RejectedField('lat'),
	lng: RejectedField('lng'),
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
/** Símbolo exportado `CreatePostContract`. */
export const CreatePostContract = {
	path: '/postas',
	method: 'POST',
	summary: 'Publish a posta as the session author.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('posta_crear')],
	idempotent: true,
	I: [{ from: 'body', schema: CreatePostBody }],
	O: v.looseObject({ id: v.string() }),
	outcomes: {
		201: 'Creada',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		403: 'Sin permiso',
		409: 'Duplicada',
		422: 'Idempotency-Key reusada con otro contenido',
		429: 'Cupo agotado'
	},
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
 * Ready Hono app answering POST /posts.
 * Mount it with `app.route('/', createPost)`.
 */
export const createPost = defineEndpoint(CreatePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	// The service owns the business rules (validated shapes, group,
	// items, transaction); the endpoint only declares the door and answers.
	// Validated body into the service raw shape: the service revalidates
	// every business rule with 400+field, so this cast only changes the type.
	const out = await createPostRow(ctx.user.userId, ctx.body as unknown as Parameters<typeof createPostRow>[1]);
	return { status: 201, body: out, headers: { Location: `/postas/${String(out['id'])}` } };
});
