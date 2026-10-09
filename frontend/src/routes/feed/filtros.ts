// TYPE: Functional
// ROLE: Lógica pura de filtros del feed UI-07 (URL + derivados).
// RESPONSIBILITY: Parsear y construir la query del feed (?canal&q&origen&...) y sus derivados.
// MAIN OPERATION: parseFeedQuery + buildFeedQuery + contarFiltros + toApiFilters.

/** Canales del muro (CANAL-01). `global` es el canal de Todo: no tiene tab propia. */
export const VALID_CANALES = ['global', 'mercado', 'eventos', 'ayuda', 'alertas', 'sistema'] as const;
export type Canal = (typeof VALID_CANALES)[number];

/** Operaciones del canal mercado. */
export const OPERACIONES = ['compra', 'venta', 'permuta', 'servicio', 'trabajo'] as const;

/** Query del feed UI-07. `canal` y `origen` viven en las tabs; el resto en el panel. */
export type FeedQuery = {
	canal: Canal | null;
	q: string;
	origen: 'todo' | 'siguiendo';
	author: string;
	group: string;
	since: string;
	until: string;
	withPhoto: boolean;
	precioMin: string;
	precioMax: string;
	operacion: string;
	lugar: string;
};

/** Propósito: leer la URL (?canal=&q=&origen=&autor=&grupo=&desde=&hasta=&foto=&precio_min=&precio_max=&operacion=&lugar=). */
export const parseFeedQuery = (params: URLSearchParams): FeedQuery => {
	const raw = params.get('canal')?.trim() ?? '';
	const canal: Canal | null = (VALID_CANALES as readonly string[]).includes(raw)
		? (raw as Canal)
		: null;
	const rawOp = params.get('operacion')?.trim().toLowerCase() ?? '';
	return {
		canal,
		q: params.get('q')?.trim() ?? '',
		origen: params.get('origen') === 'siguiendo' ? 'siguiendo' : 'todo',
		author: params.get('autor')?.trim() ?? '',
		group: params.get('grupo')?.trim() ?? '',
		since: params.get('desde')?.trim() ?? '',
		until: params.get('hasta')?.trim() ?? '',
		withPhoto: ['1', 'true', 'si', 'sí'].includes((params.get('foto') ?? '').toLowerCase()),
		precioMin: params.get('precio_min')?.trim() ?? '',
		precioMax: params.get('precio_max')?.trim() ?? '',
		operacion: (OPERACIONES as readonly string[]).includes(rawOp) ? rawOp : '',
		lugar: params.get('lugar')?.trim() ?? ''
	};
};

/** Propósito: escribir la query preservando el resto de claves no tocadas. */
export const buildFeedQuery = (
	base: URLSearchParams,
	patch: Record<string, string | undefined>
): string => {
	const query = new URLSearchParams(base.toString());
	for (const [key, value] of Object.entries(patch)) {
		if (value) query.set(key, value);
		else query.delete(key);
	}
	// Legado: nunca escribir `cat`, `categoria`, `prop`, `zona`, `orden` ni
	// `vencen-pronto`: las publicaciones no caducan y el muro es Recientes.
	for (const legacy of ['cat', 'categoria', 'prop', 'zona', 'orden', 'vencen-pronto']) query.delete(legacy);
	const queryString = query.toString();
	return queryString ? `/feed?${queryString}` : '/feed';
};

/** Propósito: cuántos filtros del panel hay (las tabs no cuentan: tienen su propio activo). */
export const contarFiltros = (query: FeedQuery): number => {
	return (
		(query.q ? 1 : 0) +
		(query.author ? 1 : 0) +
		(query.group ? 1 : 0) +
		(query.since ? 1 : 0) +
		(query.until ? 1 : 0) +
		(query.withPhoto ? 1 : 0) +
		(query.precioMin ? 1 : 0) +
		(query.precioMax ? 1 : 0) +
		(query.operacion ? 1 : 0) +
		(query.lugar ? 1 : 0)
	);
};

/** Propósito: mapea la query de la URL a los filtros del cliente del feed. */
export const toApiFilters = (fq: FeedQuery): Record<string, string | boolean> => {
	const out: Record<string, string | boolean> = {};
	if (fq.canal) out['canal'] = fq.canal;
	if (fq.q) out['q'] = fq.q;
	if (fq.origen === 'siguiendo') out['origen'] = 'siguiendo';
	if (fq.author) out['autor'] = fq.author;
	if (fq.group) out['grupo'] = fq.group;
	if (fq.since) out['desde'] = fq.since;
	if (fq.until) out['hasta'] = fq.until;
	if (fq.withPhoto) out['foto'] = true;
	if (fq.precioMin) out['precio_min'] = fq.precioMin;
	if (fq.precioMax) out['precio_max'] = fq.precioMax;
	if (fq.operacion) out['operacion'] = fq.operacion;
	if (fq.lugar) out['lugar'] = fq.lugar;
	return out;
};

/** Scroll preservado: vive en `$lib/utils/scroll` (lo usan feed y tarjetas). */
export { SCROLL_KEY, saveScroll, consumeScroll } from '$lib/utils/scroll';
