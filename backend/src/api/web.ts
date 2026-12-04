// TYPE: Functional
// ROLE: Sirve el build del frontend desde el mismo servicio que la API.
// RESPONSIBILITY: Archivos estáticos y fallback SPA a index.html, sin tocar /api.
// MAIN OPERATION: mountWeb(app) registra el handler de último recurso.
import type { Hono } from 'hono';
import { existsSync } from 'node:fs';
import { join, normalize } from 'node:path';

/** Tipos MIME que el build de SvelteKit usa (evita una dependencia extra). */
const MIME: Record<string, string> = {
	html: 'text/html; charset=utf-8',
	js: 'text/javascript; charset=utf-8',
	mjs: 'text/javascript; charset=utf-8',
	css: 'text/css; charset=utf-8',
	json: 'application/json; charset=utf-8',
	svg: 'image/svg+xml',
	png: 'image/png',
	jpg: 'image/jpeg',
	jpeg: 'image/jpeg',
	webp: 'image/webp',
	avif: 'image/avif',
	ico: 'image/x-icon',
	woff: 'font/woff',
	woff2: 'font/woff2',
	ttf: 'font/ttf',
	pdf: 'application/pdf',
	txt: 'text/plain; charset=utf-8',
	webmanifest: 'application/manifest+json',
	map: 'application/json; charset=utf-8'
};

/** Tipo MIME por extensión. */
const tipo = (ruta: string): string => MIME[ruta.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';

/** Símbolo exportado `mountWeb`. */
export const mountWeb = (app: Hono<{ Variables: { requestId: string } }>, dir?: string): void => {
	const raiz = dir ?? process.env.WEB_DIR ?? '';
	if (!raiz || !existsSync(join(raiz, 'index.html'))) return;

	app.get('*', async (c) => {
		const pedido = decodeURIComponent(new URL(c.req.url).pathname);
		// Nada de rutas del API ni intentos de salir de la carpeta.
		if (pedido.startsWith('/api') || pedido.includes('..')) return c.notFound();
		const rel = normalize(pedido).replace(/^\/+/, '');
		const archivo = rel && existsSync(join(raiz, rel)) ? join(raiz, rel) : join(raiz, 'index.html');
		const esHtml = archivo.endsWith('index.html');
		return new Response(Bun.file(archivo), {
			headers: {
				'Content-Type': tipo(archivo),
				// El index no se cachea: es el que apunta a los assets con hash.
				'Cache-Control': esHtml ? 'no-store' : 'public, max-age=31536000, immutable'
			}
		});
	});
};
