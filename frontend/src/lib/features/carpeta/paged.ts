/**
 * @module paged
 * @description Carga de Paged.js (polyfill CSS Paged Media) para la carpeta.
 *              La librería no trae tipos (verificado v0.4.3): la supresión
 *              vive acá y solo acá. Si una versión futura los trae, el check
 *              falla por supresión sin uso y hay que borrarla.
 */

export interface PagedPreviewer {
	preview(content: Element, css: unknown[], target: Element): Promise<void>;
}

/** Importa Paged.js diferido (solo se usa en /carpeta). */
export async function loadPaged(): Promise<new () => PagedPreviewer> {
	// @ts-expect-error: pagedjs v0.4.3 no distribuye tipos
	const mod = await import('pagedjs');
	return (mod as { Previewer: new () => PagedPreviewer }).Previewer;
}
