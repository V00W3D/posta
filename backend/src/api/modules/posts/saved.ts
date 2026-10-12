// TYPE: Functional
// ROLE: Favoritos propios: guardar, quitar y listar.
// RESPONSIBILITY: Tres endpoints de guardados.
// DEFINES: ver marcadores por bloque.
import { posts } from '../../../schema/posts.ts';
import { Contract, OffsetPage } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import { canSee } from '../../visibility.ts';
import { activePostById } from './reading.ts';
import { markSaved, unmarkSaved } from './seen.ts';
import { searchPosts } from './reading.ts';
import { HTTPException } from 'hono/http-exception';
import * as v from 'valibot';

// ── save-post.ts:  Endpoint POST /posts/:id/guardar (saves a favorite). ──
/**
 * The contract removes all doubt: session write, idempotent (201 new,
 * 200 already saved), invisible or missing posts are 404 without oracle.
 */
export const SavePostContract = {
	path: '/me/guardados/:id',
	method: 'PUT',
	summary: 'Save a posta as favorite (idempotent).',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	O: v.looseObject({ guardada: v.boolean() }),
	outcomes: { 200: 'Ya guardada', 201: 'Guardada', 204: 'Quitada' },
	examples: [{ title: 'save favorite', answers: { guardada: true } }]
} satisfies Contract;

/**
 * Ready Hono app answering POST /posts/:id/guardar.
 * Mount it with `app.route('/', savePost)`.
 */
export const savePost = defineEndpoint(SavePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const r = await activePostById(String(ctx.params['id']));
	if (!r) throw new HTTPException(404, { message: 'No encontrado' });
	const row = r as unknown as Record<string, string | null>;
	const ok = await canSee(ctx.user.userId, {
		authorId: String(row['author_id']),
		visibilidad: (row['visibilidad'] as string) ?? 'publica',
		grupoId: (row['grupo_id'] as string) ?? null,
		autorVisibilidad: (row['autor_visibilidad'] as string) ?? 'publico',
		grupoVisibilidad: (row['grupo_visibilidad'] as string) ?? 'publico',
		postId: String(ctx.params['id'])
	});
	if (!ok) throw new HTTPException(404, { message: 'No encontrado' });
	const nuevo = await markSaved(ctx.user.userId, String(ctx.params['id']));
	return { status: nuevo ? 201 : 200, body: { guardada: true } };
});

// ── unsave-post.ts:  Endpoint DELETE /posts/:id/guardar (removes a favorite). ──
/**
 * The contract removes all doubt: session write, always 204 idempotent.
 */
export const UnsavePostContract = {
	path: '/me/guardados/:id',
	method: 'DELETE',
	summary: 'Remove a posta from favorites.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	outcomes: { 204: 'Quitada' },
	examples: [{ title: 'unsave', answers: null }]
} satisfies Contract;

/**
 * Ready Hono app answering DELETE /posts/:id/guardar.
 * Mount it with `app.route('/', unsavePost)`.
 */
export const unsavePost = defineEndpoint(UnsavePostContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	await unmarkSaved(ctx.user.userId, String(ctx.params['id']));
	return { status: 204 };
});

// ── list-saved.ts:  Endpoint GET /cuenta/guardados (lists the own saved favorites). ──
/**
 * The contract removes all doubt: own session read, offset page from the
 * feed caps (def 20, max 50), answers the saved rows with paging headers.
 */
export const ListSavedContract = {
	path: '/me/guardados',
	method: 'GET',
	summary: 'List the own saved posts.',
	tags: ['posts'],
	guards: [requireSession],
	page: { kind: 'offset', def: 20, max: 50 },
	I: [],
	O: v.array(v.unknown()),
	outcomes: { 200: 'OK' },
	examples: [{ title: 'my favorites', answers: [{ id: '0f3b2a1e-...' }] }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /cuenta/guardados.
 * Mount it with `app.route('/', listSaved)`.
 */
export const listSaved = defineEndpoint(ListSavedContract, async (ctx, c) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	const page = ctx.page as OffsetPage;
	const { rows, total } = await searchPosts({ guardadasPor: ctx.user.userId }, ctx.user.userId, page.limit, page.offset);
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return rows;
});
