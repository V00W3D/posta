/* TYPE: Declarative/Data
 * ROLE: Re-export de SVGs generados por pipeline carpeta:diagramas.
 * RESPONSIBILITY: Expone FIGURAS desde assets generados, sin SVG manual.
 * DEFINES: FIGURAS (13 diagramas Mermaid + D2).
 */
import contexto from '$lib/assets/carpeta/diagramas/contexto.svg?raw';
import contenedores from '$lib/assets/carpeta/diagramas/contenedores.svg?raw';
import capas from '$lib/assets/carpeta/diagramas/capas.svg?raw';
import usecase from '$lib/assets/carpeta/diagramas/usecase.svg?raw';
import auth from '$lib/assets/carpeta/diagramas/auth.svg?raw';
import publicar from '$lib/assets/carpeta/diagramas/publicar.svg?raw';
import resolver from '$lib/assets/carpeta/diagramas/resolver.svg?raw';
import ciclo from '$lib/assets/carpeta/diagramas/ciclo.svg?raw';
import verificacion from '$lib/assets/carpeta/diagramas/verificacion.svg?raw';
import derIdentidad from '$lib/assets/carpeta/diagramas/der-identidad.svg?raw';
import derContenido from '$lib/assets/carpeta/diagramas/der-contenido.svg?raw';
import gantt from '$lib/assets/carpeta/diagramas/gantt.svg?raw';
import pipeline from '$lib/assets/carpeta/diagramas/pipeline.svg?raw';

/** Símbolo exportado `FIGURAS`. */
export const FIGURAS: Record<string, string> = {
	contexto,
	contenedores,
	capas,
	usecase,
	auth,
	publicar,
	resolver,
	ciclo,
	verificacion,
	'der-identidad': derIdentidad,
	'der-contenido': derContenido,
	gantt,
	pipeline,
	// Compatibilidad con contenido viejo que aún usa 'der' y 'zona'
	der: derIdentidad,
	zona: verificacion
};

/**
 * FIGURAS es una lista cerrada de SVGs estáticos generados por el pipeline
 * `carpeta:diagramas` (Mermaid + D2, sin entrada externa ni de usuario):
 * `{@html}` es seguro porque la fuente nunca es externa. Igual se verifica
 * en tests que ningún valor traiga `<script` ni atributos `on*`.
 */
const PELIGRO_SVG = /<script[\s>]|\son\w+\s*=/i;

/** true si el SVG de la lista cerrada no trae script ni handlers. */
export const figuraSegura = (name: string): boolean => {
	const svg = FIGURAS[name];
	if (!svg) return false;
	return !PELIGRO_SVG.test(svg);
}
