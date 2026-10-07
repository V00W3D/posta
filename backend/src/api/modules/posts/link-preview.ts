// TYPE: Functional
// ROLE: Endpoint GET /enlace/vista (unfurl mínimo para bloques link).
// RESPONSIBILITY: Traer el HTML, extraer og:title/og:image y devolver la tarjeta.
// MAIN OPERATION: linkPreview fetches with timeout and parses meta tags.

import * as v from 'valibot';
import { HTTPException } from 'hono/http-exception';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { limit } from '../../middleware/limits.ts';
import { defineEndpoint } from '../../mount.ts';
import type { Contract } from '../../contract.ts';

/** Contrato: vista previa de una URL (título, imagen, sitio). */
export const LinkPreviewContract = {
	path: '/enlace/vista',
	method: 'GET',
	summary: 'Unfurl a URL into a link card.',
	tags: ['posts'],
	guards: [enforceOrigin, requireSession, limit('seguir')],
	I: [{ from: 'query', schema: v.object({ url: v.pipe(v.string(), v.minLength(1), v.maxLength(2048)) }) }],
	O: v.looseObject({ url: v.string(), title: v.string(), image: v.string(), site: v.string(), description: v.string() }),
	outcomes: {
		200: 'Vista previa',
		400: 'Datos inválidos',
		401: 'Sin sesión',
		429: 'Cupo agotado'
	},
	examples: [
		{
			title: 'preview a page',
			sends: { url: 'https://example.com/nota' },
			answers: { url: 'https://example.com/nota', title: 'Nota', image: '', site: 'example.com', description: '' },
			code: 200
		}
	]
} satisfies Contract;

/** Extrae el content de un tag meta (property/name) del HTML. */
const ogOf = (html: string, key: string): string => {
	const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'i');
	const tag = re.exec(html)?.[0] ?? '';
	return /content=["']([^"']{1,280})["']/i.exec(tag)?.[1]?.trim() ?? '';
};

/** Lee hasta 1MB del cuerpo y lo decodifica (sin TextDecoder: RC-01). */
const readHead = async (res: Response): Promise<string> => {
	const reader = res.body?.getReader();
	if (!reader) return '';
	const chunks: Uint8Array[] = [];
	let size = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done || !value) break;
		chunks.push(value);
		size += value.length;
		if (size > 1_000_000) break;
	}
	void reader.cancel().catch(() => {});
	const total = new Uint8Array(size);
	let at = 0;
	for (const c of chunks) {
		total.set(c, at);
		at += c.length;
	}
	return Buffer.from(total).toString('utf8');
};

/**
 * Ready Hono app answering GET /enlace/vista.
 * Mount it with `app.route('/', linkPreview)`.
 */
export const linkPreview = defineEndpoint(LinkPreviewContract, async (ctx) => {
	// Session guard ran before: without a caller this line never executes.
	if (!ctx.user) throw new HTTPException(401, { message: 'Credenciales inválidas' });
	let target: URL;
	try {
		target = new URL(String(ctx.query?.['url'] ?? ''));
	} catch {
		throw new HTTPException(400, { message: 'Datos inválidos: url: no es una URL válida' });
	}
	if (target.protocol !== 'http:' && target.protocol !== 'https:')
		throw new HTTPException(400, { message: 'Datos inválidos: url: solo http(s)' });
	const site = target.hostname.replace(/^www\./, '');
	let html = '';
	try {
		const res = await fetch(target, {
			signal: AbortSignal.timeout(8000),
			headers: { 'user-agent': 'posta-linkbot/1.0', accept: 'text/html' }
		});
		html = await readHead(res);
	} catch {
		html = '';
	}
	const pick = (v: string): string => v.slice(0, 280);
	const title = pick(ogOf(html, 'og:title') || /<title[^>]*>([^<]{1,280})<\/title>/i.exec(html)?.[1]?.trim() || site);
	let image = pick(ogOf(html, 'og:image') || ogOf(html, 'twitter:image'));
	const description = pick(ogOf(html, 'og:description') || ogOf(html, 'description'));
	if (image && !/^https?:\/\//i.test(image)) {
		try {
			image = new URL(image, target).toString();
		} catch {
			image = '';
		}
	}
	return { status: 200 as const, body: { url: target.toString(), title, image, site, description } };
});
