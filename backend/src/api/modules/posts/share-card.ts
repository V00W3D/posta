// TYPE: Functional
// ROLE: Endpoint GET /compartir/posts/:id (public Open Graph card).
// RESPONSIBILITY: Declaring its own contract and serving minimal HTML with
// og:title/og:image/og:url plus a redirect to the client.
// MAIN OPERATION: shareCard is a ready Hono app answering the contract.

import * as v from 'valibot';
import { isPublicPost } from '../../visibility.ts';
import { extractText, imageUrls, type Doc } from '../../../contracts/doc.ts';
import { postDetailById } from './feed-rows.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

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
	path: '/compartir/postas/:id',
	method: 'GET',
	summary: 'Public Open Graph card with redirect to the client.',
	tags: ['posts'],
	guards: [],
	I: [{ from: 'params', schema: v.object({ id: v.pipe(v.string(), v.uuid()) }) }],
	outcomes: { 200: 'OK', 404: 'No encontrado' },
	examples: [{ title: 'tarjeta pública', answers: '(html con og:*)', code: 200 }]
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
		const t = card(url, destino, 'Posta', 'Esa posta no existe o ya no está vigente.', null, 404);
		return { status: 404, html: t.html, headers: { 'Cache-Control': 'public, max-age=60' } };
	}
	const texto = extractText((r.doc ?? []) as Doc);
	const primero = texto.split('\n')[0] ?? 'Posta';
	const t = card(url, destino, primero.slice(0, 120), texto.slice(0, 200) || primero, (imageUrls((r.doc ?? []) as Doc)[0] ?? null), 200);
	return { status: 200, html: t.html, headers: { 'Cache-Control': 'public, max-age=300' } };
});
