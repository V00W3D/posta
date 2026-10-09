// TYPE: Functional
// ROLE: Lógica pura de filtros/orden del feed UI-07 (URL + derivados).
// RESPONSIBILITY: Parsear y construir la query del feed y sus derivados.
// MAIN OPERATION: parseFeedQuery + buildFeedQuery + contarFiltros.

/** Canales del muro (CANAL-01). */
export const VALID_CANALES = ['global', 'mercado', 'eventos', 'ayuda', 'alertas', 'sistema'] as const;
export type Canal = (typeof VALID_CANALES)[number];

/** Query del feed UI-07. `canal` y `origen` viven en las tabs; el resto en el panel. */
export type FeedQuery = {
	canal: Canal | null;
	q: string;
	orden: 'nuevas' | 'vencen-pronto';
	origen: 'todo' | 'siguiendo';
	author: string;
	group: string;
	since: string;
	until: string;
	withPhoto: boolean;
	precioMin: string;
	precioMax: string;
};

export const VALID_ORDERS = ['nuevas', 'vencen-pronto'] as const;

/** Propósito: leer la URL (?canal=&q=&orden=&origen=&autor=&grupo=&desde=&hasta=&foto=&precio_min=&precio_max=). */
export const parseFeedQuery = (params: URLSearchParams): FeedQuery => {
	const raw = params.get('canal')?.trim() ?? '';
	const canal: Canal | null = (VALID_CANALES as readonly string[]).includes(raw)
		? (raw as Canal)
		: null;
	const sortParam = params.get('orden');
	return {
		canal,
		q: params.get('q')?.trim() ?? '',
		orden: sortParam === 'vencen-pronto' ? 'vencen-pronto' : 'nuevas',
		origen: params.get('origen') === 'siguiendo' ? 'siguiendo' : 'todo',
		author: params.get('autor')?.trim() ?? '',
		group: params.get('grupo')?.trim() ?? '',
		since: params.get('desde')?.trim() ?? '',
		until: params.get('hasta')?.trim() ?? '',
		withPhoto: ['1', 'true', 'si', 'sí'].includes((params.get('foto') ?? '').toLowerCase()),
		precioMin: params.get('precio_min')?.trim() ?? '',
		precioMax: params.get('precio_max')?.trim() ?? ''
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
	// Legado: nunca escribir `cat`, `categoria`, `prop` ni `zona`, solo `canal`.
	query.delete('cat');
	query.delete('categoria');
	query.delete('prop');
	query.delete('zona');
	const queryString = query.toString();
	return queryString ? `/feed?${queryString}` : '/feed';
};

/** Propósito: cuántos filtros del panel hay (las tabs no cuentan: tienen su propio activo). */
export const contarFiltros = (query: FeedQuery): number => {
	return (
		(query.q ? 1 : 0) +
		(query.orden !== 'nuevas' ? 1 : 0) +
		(query.author ? 1 : 0) +
		(query.group ? 1 : 0) +
		(query.since ? 1 : 0) +
		(query.until ? 1 : 0) +
		(query.withPhoto ? 1 : 0) +
		(query.precioMin ? 1 : 0) +
		(query.precioMax ? 1 : 0)
	);
};

/** Propósito: mapea la query de la URL a los filtros del cliente del feed. */
export const toApiFilters = (fq: FeedQuery): Record<string, string | boolean> => {
	const out: Record<string, string | boolean> = { orden: fq.orden };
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
	return out;
};

/** Scroll preservado: vive en `$lib/utils/scroll` (lo usan feed y tarjetas). */
export { SCROLL_KEY, saveScroll, consumeScroll } from '$lib/utils/scroll';
