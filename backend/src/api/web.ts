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
/**
 * Prefijos de las rutas que la app sabe mostrar. Una ruta fuera de esta lista
 * (y sin archivo detrás) responde 404: el shell sólo para navegación real, no
 * para cualquier invento, que es lo que confunde a los escáneres.
 */
const RUTAS_APP = [
	'/inicio',
	'/ingresar',
	'/crear-cuenta',
	'/verificar',
	'/recuperar',
	'/autorizar',
	'/persona',
	'/normas',
	'/terminos',
	'/ajustes',
	'/mensajes',
	'/admin',
	'/grupos',
	'/grupo',
	'/guardados',
	'/notificaciones',
	'/posta',
	'/carpeta',
	'/pdf',
	'/solicitudes',
	'/sesiones',
	'/mantenimiento'
];

/** true si la ruta la resuelve la app (o es la raíz). */
const esRutaApp = (ruta: string): boolean => {
	if (ruta === '/' || ruta === '') return true;
	return RUTAS_APP.some((base) => ruta === base || ruta.startsWith(`${base}/`));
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
		const existe = rel !== '' && existsSync(join(raiz, rel));
		// Ruta desconocida y sin archivo: 404 de verdad, no el shell disfrazado.
		if (!existe && !esRutaApp(pedido)) return c.notFound();
		const archivo = existe ? join(raiz, rel) : join(raiz, 'index.html');
		const esHtml = archivo.endsWith('index.html');
		// Los textos de raíz (security.txt, robots, sitemap) se corrigen sin
		// cambiar de nombre: cache inmutable ahí deja la versión vieja un año.
		const esTexto = /\.(txt|xml)$/i.test(archivo);
		return new Response(Bun.file(archivo), {
			headers: {
				'Content-Type': tipo(archivo),
				// El index no se cachea: es el que apunta a los assets con hash.
				'Cache-Control': esHtml || esTexto ? 'no-store' : 'public, max-age=31536000, immutable'
			}
		});
	});
};
