/**
 * @module papel
 * @description Pasteles del papel (TINTA_BASE) y fondo por categoría
 *              del catálogo (BACKGROUNDS + backgroundOfCategory).
 *              Puro y testeable.
 */

/** Pasteles cerrados de tinta (claves válidas del estilo, más 'auto'). */
export const TINTA_BASE: Record<string, string> = {
	marfil: '#faf6ec',
	arena: '#f0e2c8',
	celeste: '#e3eef7',
	menta: '#e2f1e6',
	rosa: '#f7e6e4',
	lila: '#e9e6f5'
};

/** Fondo por categoría: color de fondo + acento.
 *  Fuente única: los slugs canónicos son los 7 del catálogo del backend
 *  (GET /categorias, seed `categorias`); `papel.cssVariables()` genera las
 *  variables `--color-papel-*` / `--color-cinta-*` de app.css, así que no
 *  hay dos copias de hex. Los alias viejos (`ventas`, `perdidos`, …)
 *  existen solo por compatibilidad con datos ya guardados. */
/** Un par fondo/acento del catálogo (DIS-01). */
export type ParFondo = {
	fondo: string;
	acento: string;
	icono: string;
}
/** Los 7 pares del catálogo (DIS-01), en orden de `sort_order` del seed.
 *  Fuente única: app.css los espeja y `accent_hex` del seed coincide
 *  con la cinta. La categoría legacy solo vive en el wire; la UI visible
 *  usa propiedades (PROPERTY_PAPERS) desde D-34. */
export const BACKGROUNDS: Record<string, ParFondo> = {
	venta_oferta: { fondo: '#f3e3a9', acento: '#a8681f', icono: 'tag' },
	objetos_perdidos: { fondo: '#d5e6ee', acento: '#3f7390', icono: 'search' },
	alerta_reporte: { fondo: '#f1d3c8', acento: '#9a3a26', icono: 'triangle-alert' },
	ayuda_mutua: { fondo: '#ddebdd', acento: '#4e6b43', icono: 'hand-heart' },
	propuesta: { fondo: '#e6dff0', acento: '#5f4a7d', icono: 'lightbulb' },
	servicio: { fondo: '#d8e8e4', acento: '#2f6e68', icono: 'wrench' },
	lugares: { fondo: '#eedfc3', acento: '#7a5f12', icono: 'map-pin' }
};
/** Alias de slugs viejos → slug canónico (datos ya guardados). */
const ALIAS_CATEGORIA: Record<string, string> = {
	ventas: 'venta_oferta',
	venta: 'venta_oferta',
	perdidos: 'objetos_perdidos',
	perdido: 'objetos_perdidos',
	perdida: 'objetos_perdidos',
	perdidas: 'objetos_perdidos',
	alerta: 'alerta_reporte',
	alertas: 'alerta_reporte',
	servicios: 'ayuda_mutua',
	ayuda: 'ayuda_mutua',
	eventos: 'propuesta',
	evento: 'propuesta',
	busquedas: 'lugares',
	busqueda: 'lugares',
	avisos: 'lugares',
	aviso: 'lugares'
};
/** Resuelve el fondo de una categoría (tinta + acento). Clave
 *  desconocida → marfil con acento de venta (visible pero sobria).
 *  Uso interno/compatibilidad: la UI visible usa `PROPERTY_PAPERS`. */
export const backgroundOfCategory = (category: string): { tinta: string; acento: string } => {
	const canonico = BACKGROUNDS[category] ? category : (ALIAS_CATEGORIA[category] ?? null);
	if (canonico && BACKGROUNDS[canonico]) {
		const v = BACKGROUNDS[canonico]!;
		return { tinta: v.fondo, acento: v.acento };
	}
	return { tinta: TINTA_BASE['marfil']!, acento: '#a8681f' };
}

