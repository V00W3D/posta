// TYPE: Functional
// ROLE: Tarjeta Open Graph para compartir postas.
import { Doc, extractText, imageUrls } from '../../../contracts/doc.ts';
import { posts } from '../../../schema/posts.ts';
import { Contract } from '../../contract.ts';
import { defineEndpoint } from '../../mount.ts';
import { isPublicPost } from '../../visibility.ts';
import { postDetailById, vigente } from './feed-rows.ts';
import { recordView } from './seen.ts';
import { viewPost } from './feed-search.ts';
import * as v from 'valibot';

// ── share-card.ts:  Endpoint GET /compartir/posts/:id (public Open Graph card). ──
/**
 * Escapes text for HTML attribute/content (the card mirrors author words).
 */
const esc = (s: string): string =>
	s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * Minimal OG card: crawlers read the tags; a real browser jumps to the client
 * with the meta refresh. Always the same HTML (no preview variants).
 * Private, deleted, expired or missing shows the generic card with 404 and
 * never leaks the title. Never counts a view nor spreads: reads straight
 * without viewPost/recordView.
 */
const card = (
	url: string,
	destino: string,
	titulo: string,
	descripcion: string,
	photo: string | null,
	estado: 200 | 404
): { html: string; estado: 200 | 404 } => {
	const imagen = `<meta property="og:image" content="${esc(photo ?? `${new URL(url).origin}/social.svg`)}" />`;
	const html =
		'<!DOCTYPE html><html lang="es"><head><meta charset="utf-8" />' +
		`<titulo>${esc(titulo)}</titulo>` +
		`<meta property="og:title" content="${esc(titulo)}" />` +
		`<meta property="og:description" content="${esc(descripcion)}" />` +
		imagen +
		`<meta property="og:url" content="${esc(url)}" />` +
		'<meta property="og:type" content="article" />' +
		`<meta http-equiv="refresh" content="0;url=${esc(destino)}" />` +
		'</head><body>' +
		`<p><a href="${esc(destino)}">${esc(titulo)}</a></p>` +
		'<script>location.replace(document.querySelector("a").href);</script>' +
		'</body></html>';
	return { html, estado };
};

/**
 * The contract removes all doubt: public read, uuid param, HTML answers
 * (generic card with 404 when not public). The 60s/300s caches ride headers.
 */
export const ShareCardContract = {
	path: '/postas/:id/tarjeta',
	method: 'GET',
	summary: 'Public Open Graph card with redirect to the client.',
	tags: ['posts'],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	examples: [{ title: 'tarjeta pública', answers: '(html con og:*)' }]
} satisfies Contract;

/**
 * Ready Hono app answering GET /compartir/posts/:id.
 * Mount it with `app.route('/', shareCard)`.
 */
export const shareCard = defineEndpoint(ShareCardContract, async (ctx, c) => {
	const base = new URL(c.req.url);
	const id = String(ctx.params['id']);
	const url = `${base.origin}/compartir/postas/${id}`;
	const destino = `/postas/${id}`;
	const r = await postDetailById(id);
	// Only public posts show their title; restricted visibility answers the
	// generic card with 404, same as deleted/expired/missing.
	if (!r || !isPublicPost((r as { visibilidad?: string }).visibilidad)) {
		const t = card(url, destino, 'Posta', 'Esa publicación no existe o ya no está vigente.', null, 404);
		return { status: 404, html: t.html, headers: { 'Cache-Control': 'public, max-age=60' } };
	}
	const texto = extractText((r.doc ?? []) as Doc);
	const primero = texto.split('\n')[0] ?? 'Posta';
	const t = card(url, destino, primero.slice(0, 120), texto.slice(0, 200) || primero, (imageUrls((r.doc ?? []) as Doc)[0] ?? null), 200);
	return { status: 200, html: t.html, headers: { 'Cache-Control': 'public, max-age=300' } };
});
