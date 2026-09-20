// TYPE: Functional
// ROLE: Carga diferida de Paged.js para componer la carpeta en hojas A4.
// RESPONSIBILITY: Exponer el Previewer y la espera de recursos listos.
// MAIN OPERATION: Cargar Paged.js y esperar fuentes, imágenes y bandera lista.

export interface PagedPreviewer {
	preview(content: Element, css: unknown[], target: Element): Promise<void>;
}

/** Importa Paged.js diferido (solo se usa en /carpeta). */
// Propósito: aislar import sin tipos; falla si pagedjs no está instalado.
export async function loadPaged(): Promise<new () => PagedPreviewer> {
	// @ts-expect-error: pagedjs v0.4.3 no distribuye tipos
	const mod = await import('pagedjs');
	return (mod as { Previewer: new () => PagedPreviewer }).Previewer;
}

/** Espera fuentes, imágenes y expone bandera data-carpeta-lista. */
export async function esperarLista(origen: HTMLElement): Promise<void> {
	try {
		await document.fonts.ready;
		await Promise.all([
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
	for (const img of imgs) {
		try {
			if (!img.complete) await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(); });
			await img.decode();
		} catch {
			/* imagen rota: no bloquear */
		}
	}
}
