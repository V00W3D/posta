// TYPE: Functional
// ROLE: Carga diferida de Paged.js para componer la carpeta en hojas A4.
// RESPONSIBILITY: Exponer el Previewer y la espera de recursos listos.
// MAIN OPERATION: Cargar Paged.js y esperar fuentes, imágenes y bandera lista.

export interface PagedPreviewer {
	preview(content: Element, css: unknown[], target: Element): Promise<void>;
}

/** Regla @page única de la carpeta (misma que documento.css): se pasa como
 *  inline a Paged.js porque el escaneo automático cae a Letter en este build.
 *  El test compara size + márgenes contra documento.css (no-frágil: solo
 *  tokens clave, no el texto entero). */
export const AT_PAGE_CARPETA =
	'@page{size:A4;margin:24mm 16mm 20mm 16mm;@top-left{content:"UTN-FRT";font-family:"Figtree",sans-serif;font-size:8.5pt;color:#55565c;border-bottom:0.5pt solid #c9c4b8;padding-bottom:3pt}@top-center{content:"";border-bottom:0.5pt solid #c9c4b8}@top-right{content:string(titulo-corriente,first);font-family:"Figtree",sans-serif;font-size:8.5pt;color:#55565c;text-align:right;border-bottom:0.5pt solid #c9c4b8;padding-bottom:3pt}@bottom-left{content:"Posta \\2014 Trabajo Final Integrador";font-family:"Figtree",sans-serif;font-size:8.5pt;color:#55565c;border-top:0.5pt solid #c9c4b8;padding-top:3pt}@bottom-right{content:"P\\00e1gina " counter(page) " de " counter(pages);font-family:"Figtree",sans-serif;font-size:8.5pt;color:#55565c;text-align:right;border-top:0.5pt solid #c9c4b8;padding-top:3pt}} @page portada{margin:20mm 16mm 20mm 16mm;@top-left{content:none;border:none}@top-center{content:none;border:none}@top-right{content:none;border:none}@bottom-left{content:none;border:none}@bottom-right{content:none;border:none}} .doc-portada{page:portada;break-after:page} .doc-seccion{break-before:page} .doc-indice{break-after:page} h2{string-set:titulo-corriente content()}';

/** Importa Paged.js diferido (solo se usa en /carpeta). */
// Propósito: aislar import sin tipos; falla si pagedjs no está instalado.
export async function loadPaged(): Promise<new () => PagedPreviewer> {
	// @ts-expect-error: pagedjs v0.4.3 no distribuye tipos
	const mod = await import('pagedjs');
	return (mod as { Previewer: new () => PagedPreviewer }).Previewer;
}

/** Espera fuentes, imágenes y expone bandera data-carpeta-lista. */
export async function esperarLista(
	origen: HTMLElement,
	timeoutMs = 10000
): Promise<void> {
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
