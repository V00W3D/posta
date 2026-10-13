// TYPE: Functional
// ROLE: Tablero: lista, detalle y catalogo de canales.
import { CANALES, CANAL_LABELS, isCanal } from '../../../contracts/canales.ts';
import { SEARCH_LIMITS } from '../../../contracts/index.ts';
import { posts } from '../../../schema/posts.ts';
import { Contract, OffsetPage } from '../../contract.ts';
import { ipOf, optionalUser } from '../../middleware/auth.ts';
import { defineEndpoint } from '../../mount.ts';
import { HTTPException } from 'hono/http-exception';
import { BoardQuery, contentTypes, numFiltro, searchPosts, viewPost } from './feed-search.ts';
import * as v from 'valibot';

// ── list-posts.ts:  Endpoint GET /posts (active board with offset pagination). ──
/**
 * The contract removes all doubt: public board, offset page from the
 * listing caps (def 100, max 200), answers the row array with
 * X-Total-Count/X-Has-More headers set by the function.
 */
/** Símbolo exportado `ListPostsContract`. */
export const ListPostsContract = {
	path: '/postas',
	method: 'GET',
	summary: 'List the active posta board with filters.',
	tags: ['posts'],
	page: { kind: 'offset', def: 100, max: 200 },
	I: [{ from: 'query', schema: BoardQuery }],
	O: v.array(v.unknown()),
	examples: [
		{
			title: 'first board page',
			answers: [{ id: '0f3b2a1e-...' }],
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /posts.
 * Mount it with `app.route('/', listPosts)`.
 */
export const listPosts = defineEndpoint(ListPostsContract, async (ctx, c) => {
	// Optional caller: the board is public, the service personalizes when known.
	const page = ctx.page as OffsetPage;
	const q = ctx.query as Record<string, string | undefined>;
	const canales = `${q['canal'] ?? ''},${q['canales'] ?? ''}`.split(',').map((s) => s.trim()).filter((s) => isCanal(s) && s.length <= SEARCH_LIMITS.slugCategoria.max);
	const me = await optionalUser(c);
	const { rows, total } = await searchPosts(
		{
			text: q['q']?.trim() || null,
			canales,
			autor: q['autor']?.trim() || null,
			grupo: q['grupo']?.trim() || null,
			desde: q['desde']?.trim() || null,
			hasta: q['hasta']?.trim() || null,
			atributoKey: q['atributo_clave']?.trim() || null,
			atributoValor: q['atributo_valor']?.trim() || null,
			operacion: q['operacion']?.trim() || null,
			lugar: q['lugar']?.trim() || null,
			withPhoto: q['foto'] != null,
			conTipos: contentTypes(q),
			precioMin: numFiltro(q['precio_min']),
			precioMax: numFiltro(q['precio_max']),
			origen: (q['origen'] as 'siguiendo' | undefined) ?? null
		},
		me?.userId ?? null,
		page.limit,
		page.offset
	);
	// Same headers the legacy paginado() set: total plus whether more remains.
	c.header('X-Total-Count', String(total));
	c.header('X-Has-More', String(page.offset + page.limit < Number(total)));
	return rows;
});

// ── get-post.ts:  Endpoint GET /posts/:id (public detail, 404 without oracle). ──
/**
 * The contract removes all doubt: public (no guards), uuid param (malformed
 * is 404 like missing, no oracle), answers the live detail even when solved.
 */
export const GetPostContract = {
	path: '/postas/:id',
	method: 'GET',
	summary: 'Show the live detail of a posta.',
	tags: ['posts'],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	examples: [
		{
			title: 'live detail',
			answers: { id: '0f3b2a1e-...' },
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /posts/:id.
 * Mount it with `app.route('/', getPost)`.
 */
export const getPost = defineEndpoint(GetPostContract, async (ctx, c) => {
	// Public read with view counting: the service records the view by IP.
	const me = await optionalUser(c);
	const detail = await viewPost(String(ctx.params['id']), me?.userId ?? null, ipOf(c));
	if (!detail) throw new HTTPException(404, { message: 'No encontrado' });
	return detail;
});

// ── list-categories.ts:  Endpoint GET /canales (fixed channel catalog). ──
/** A single channel as returned by the GET. */
const CanalOutput = v.object({
	slug: v.string(),
	label_es: v.string()
});

/**
 * The contract removes all doubt: public (no guards at all), nothing enters
 * (empty I), answers a channel array, only 200 is possible.
 */
export const ListCanalesContract = {
	path: '/canales',
	method: 'GET',
	summary: 'List the fixed channel catalog.',
	tags: ['catalogs'],
	I: [],
	O: v.array(CanalOutput),
	cache: 'public, max-age=300',
	examples: [
		{
			title: 'catalog with the 6 channels',
			answers: [{ slug: 'mercado', label_es: 'Mercado' }],
		}
	]
} satisfies Contract;

/**
 * Ready Hono app answering GET /canales.
 * Mount it with `app.route('/', listCanales)`.
 */
export const listCanales = defineEndpoint(ListCanalesContract, async () => {
	// Fixed catalog from the contract: no DB roundtrip.
	return CANALES.map((slug) => ({ slug, label_es: CANAL_LABELS[slug] }));
});
