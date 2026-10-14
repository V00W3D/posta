// TYPE: Functional
// ROLE: Endpoints de escritura: alta, edicion y borrado propio.
import { posts } from '../../../schema/posts.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { requireAuthorOrGroupRole } from './base.ts';
import { CreatePostInput, EditPostInput } from '../../../contracts/index.ts';
import { RejectedField, createPostRow, deletePostRow, editPost, resolvePostRow } from './post-write.ts';
import { and } from 'drizzle-orm';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── create-post.ts:  Endpoint POST /posts (publishes with the session author). ──
/**
 * Full body: the shared schema plus the backend-only extras the service
 * validates strictly (price/place/flags/group/visibility). Declared here so
 * nothing arrives through the raw-JSON back door anymore.
 * Q-04: zone/lat/lng se eliminaron; si llegan son 400 (campo desconocido).
 */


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
	visibilidad: v.optional(v.unknown()),
	modo_evento: v.optional(v.unknown()),
	fecha_evento: v.optional(v.unknown())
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
	I: [{ from: 'body', schema: CreatePostBody }],
	O: v.looseObject({ id: v.string() }),
	outcomes: {
		201: 'Creada',
	},
	examples: [
		{
			title: 'aviso simple',
			sends: { canal: 'global', titulo: 'Bicicleta perdida', cuerpo: 'En la plaza' },
			answers: { id: '0f3b2a1e-...' },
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

// ── update-post.ts:  Endpoint PATCH /posts/:id (edits the own posta). ──
/**
 * The contract removes all doubt: session write, authorship owned by the
 * single guard (foreign is 403), body validated by the shared schema.
 * Q-04: zone/lat/lng se eliminaron; si llegan son 400 (campo desconocido).
 */


const EditPostBody = v.object({
	...EditPostInput.entries,
	estado: v.optional(v.picklist(['resuelta'])),
	zone: RejectedField('zone'),
	lat: RejectedField('lat'),
	lng: RejectedField('lng')
});

/** Contrato del endpoint PATCH /postas/:id (edita la posta propia). */
export const UpdatePostContract = {
	path: '/postas/:id',
	method: 'PATCH',
	summary: 'Edit the own posta.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, requireAuthorOrGroupRole()],
	I: [
		{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) },
		{ from: 'body', schema: EditPostBody }
	],
	examples: [
		{
			title: 'title fix',
			sends: { titulo: 'Bici encontrada' },
			answers: { id: '0f3b2a1e-...' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering PATCH /posts/:id.
 * Mount it with `app.route('/', updatePost)`.
 */
export const updatePost = defineEndpoint(UpdatePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const body = { ...(ctx.body as Record<string, unknown>) };
	if (body['estado'] === 'resuelta') {
		delete body['estado'];
		return resolvePostRow(ctx.user.userId, String(ctx.params['id']));
	}
	return editPost(ctx.user.userId, String(ctx.params['id']), body);
});

// ── delete-post.ts:  Endpoint DELETE /posts/:id (archives the own posta, soft delete). ──
/**
 * The contract removes all doubt: session write, authorship owned by the
 * single guard, soft delete answering 200 idempotent (retry also 200).
 */
export const DeletePostContract = {
	path: '/postas/:id',
	method: 'DELETE',
	summary: 'Archive the own posta.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, requireAuthorOrGroupRole()],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	outcomes: { 204: 'Archivada' },
	examples: [{ title: 'archive mine', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /posts/:id.
 * Mount it with `app.route('/', deletePost)`.
 */
export const deletePost = defineEndpoint(DeletePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await deletePostRow(ctx.user.userId, String(ctx.params['id']));
	return { status: 204 };
});
