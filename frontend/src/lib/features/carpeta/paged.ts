// TYPE: Functional
// ROLE: Carga diferida de Paged.js para componer la carpeta en hojas A4.
// RESPONSIBILITY: Exponer el Previewer y la espera de recursos listos.
// MAIN OPERATION: Cargar Paged.js y esperar fuentes, imágenes y bandera lista.

/** Símbolo exportado `PagedPreviewer`. */
export type PagedPreviewer = {
	preview(content: Element, css: unknown[], target: Element): Promise<void>;
}

/** Regla @page única de la carpeta (misma que documento.css): se pasa como
 *  inline a Paged.js porque el escaneo automático cae a Letter en este build.
 *  Las cajas de margen nativas van anuladas (Chromium las ubica fuera del
 *  área de texto y su contenido no es extraíble); el encabezado/pie real es
 *  DOM inyectado por hoja. El test compara size + márgenes (no-frágil). */
/** Símbolo exportado `AT_PAGE_CARPETA`. */
export const AT_PAGE_CARPETA =
	'@page{size:A4;margin:26mm 24mm 24mm 24mm;@top-left{content:none;border:none}@top-center{content:none;border:none}@top-right{content:none;border:none}@bottom-left{content:none;border:none}@bottom-right{content:none;border:none}} @page portada{margin:22mm 24mm 22mm 24mm;@top-left{content:none;border:none}@top-center{content:none;border:none}@top-right{content:none;border:none}@bottom-left{content:none;border:none}@bottom-right{content:none;border:none}} @page apaisada{size:A4 landscape;margin:20mm 12mm 20mm 12mm;@top-left{content:none;border:none}@top-center{content:none;border:none}@top-right{content:none;border:none}@bottom-left{content:none;border:none}@bottom-right{content:none;border:none}} .doc-portada{page:portada;break-after:page} .doc-apaisada{page:apaisada;break-before:page;break-after:page} .doc-apaisada figure svg{width:100%!important;height:auto!important;max-width:100%!important} .doc-seccion{break-before:page} .doc-indice{break-after:page} h2{string-set:titulo-corriente content()} h2,h3,h4{break-after:avoid} .doc-tabla-leyenda,.doc-fichas-leyenda{break-after:avoid}';

/** Importa Paged.js diferido (solo se usa en /carpeta). */
// Propósito: aislar import sin tipos; falla si pagedjs no está instalado.
export const loadPaged = async (): Promise<new () => PagedPreviewer> => {
	// @ts-expect-error: pagedjs v0.4.3 no distribuye tipos
	const mod = await import('pagedjs');
	return (mod as { Previewer: new () => PagedPreviewer }).Previewer;
}

/** Espera fuentes, imágenes y expone bandera data-carpeta-lista. */
export const esperarLista = async (origen: HTMLElement, timeoutMs = 10000): Promise<void> => {
	const conLimite = async <T>(p: Promise<T>, ms: number): Promise<T | null> => {
		let t: ReturnType<typeof setTimeout> | undefined;
		try {
			return await Promise.race([
				p,
				new Promise<null>((res) => {
					t = setTimeout(() => res(null), ms);
				})
			]);
		} finally {
			if (t) clearTimeout(t);
		}
	};
	try {
		await conLimite(document.fonts.ready, timeoutMs);
		await Promise.allSettled([
			document.fonts.load('11pt Figtree'),
			document.fonts.load('600 11pt Figtree'),
			document.fonts.load('22pt Fraunces'),
			document.fonts.load('600 22pt Fraunces'),
			document.fonts.load('14pt Fraunces')
		]);
	} catch {
		/* sin fuentes: seguir */
	}
	const imgs = Array.from(origen.querySelectorAll('img'));
	await Promise.allSettled(
		imgs.map(async (img) => {
			try {
				if (!img.complete)
					await conLimite(
						new Promise<void>((res, rej) => {
							img.addEventListener('load', () => res(), { once: true });
							img.addEventListener('error', () => rej(), { once: true });
						}),
						timeoutMs
					);
				await conLimite(img.decode(), timeoutMs);
			} catch {
				/* imagen rota: no bloquear */
			}
		})
	);
	// Bandera para tests/automatización: recursos listos.
	origen.dataset.carpetaLista = 'true';
}
