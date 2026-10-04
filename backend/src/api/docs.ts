// TYPE: Functional
// ROLE: Referencia Scalar de la API servida desde el mismo origen.
// RESPONSIBILITY: HTML de /docs y bundle local (/docs/scalar.js + /docs/chunks/*) sin CDN.
// MAIN OPERATION: docsHtml arma la página; resolveScalarBundle ubica el ESM.


/** Nombre del esquema de seguridad por cookie declarado en el OpenAPI. */
const COOKIE_SCHEME = 'cookieAuth';

/** CSS de Scalar con los tokens del producto (fondo paper, acento brand). */
const CUSTOM_CSS = [
	':root{--scalar-color-accent:#1f5c4d;--scalar-background-1:#f4f1ea;--scalar-background-2:#fdfcf9;}',
	'.light-mode{--scalar-color-accent:#1f5c4d;--scalar-background-1:#f4f1ea;}',
	'body{font-family:Barlow,system-ui,sans-serif;}'
].join('\n');

/** Arma el HTML de /docs con el visor apuntando al bundle y al spec locales. */
export const docsHtml = (isProd: boolean): string => {
	const config = {
		url: '/api-openapi.json',
		layout: 'modern',
		withDefaultFonts: false,
		customCss: CUSTOM_CSS,
		authentication: { preferredSecurityScheme: COOKIE_SCHEME },
		defaultOpenAllTags: false,
		hideDownloadButton: false,
		hideTestRequestButton: isProd
	};
	const encoded = JSON.stringify(config).replace(/"/g, '&quot;');
	return [
		'<!doctype html>',
		'<html lang="es">',
		'<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
		'<title>Posta · Referencia de la API</title></head>',
		'<body>',
		`<script id="api-reference" data-url="/api-openapi.json" data-configuration="${encoded}"></script>`,
		'<script type="module" src="/docs/scalar.js"></script>',
		'</body></html>'
	].join('\n');
};

/** Resuelve en disco el bundle ESM del visor (@scalar/api-reference). */
export const resolveScalarBundle = (): string => {
	const rel = 'node_modules/@scalar/api-reference/dist/browser/standalone.esm.js';
	const candidates = [
		`${import.meta.dir}/../../${rel}`,
		`${process.cwd()}/${rel}`,
		`${import.meta.dir}/../${rel}`
	];
	for (const p of candidates) {
		const f = Bun.file(p);
		if (f.size > 0) return p;
	}
	throw new Error(`Bundle Scalar no encontrado (se buscó en: ${candidates.join(', ')})`);
};

/** CSP de /docs: solo mismo origen, sin hosts externos. */
export const DOCS_CSP =
	"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
	"img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; " +
	"base-uri 'self'; frame-ancestors 'none'";
