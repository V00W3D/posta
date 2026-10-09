// TYPE: Functional
// ROLE: Lógica pura de filtros/orden del feed UI-07 (URL + derivados).
// RESPONSIBILITY: Parsear y construir la query del feed (?canal&q&orden) y sus derivados.
// MAIN OPERATION: parseFeedQuery + buildFeedQuery + contarFiltros.

/** Canales del muro (CANAL-01). */
export const VALID_CANALES = ['global', 'mercado', 'eventos', 'ayuda', 'alertas', 'sistema'] as const;
export type Canal = (typeof VALID_CANALES)[number];

/** Query del feed UI-07. `canal` filtra por un canal (backend ?canal=). */
export type FeedQuery = {
	canal: Canal | null;
	q: string;
	orden: 'nuevas' | 'vencen-pronto';
	origen: 'todo' | 'siguiendo';
};

export const VALID_ORDERS = ['nuevas', 'vencen-pronto'] as const;

/** Propósito: leer la URL (?canal=&q=&orden=&origen=). */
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
		origen: params.get('origen') === 'siguiendo' ? 'siguiendo' : 'todo'
	};
};

/** Propósito: escribir la query preservando el resto de claves no tocadas. */
export const buildFeedQuery = (
	base: URLSearchParams,
	patch: Partial<{
		canal: string | undefined;
		q: string | undefined;
		orden: string | undefined;
		origen: string | undefined;
		publicar: string | undefined;
		post: string | undefined;
	}>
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

/** Propósito: cuántos filtros activos hay (canal cuenta como uno + texto). */
export const contarFiltros = (query: FeedQuery): number => {
	return (query.canal ? 1 : 0) + (query.q ? 1 : 0);
};

/** Scroll preservado: vive en `$lib/utils/scroll` (lo usan feed y tarjetas). */
export { SCROLL_KEY, saveScroll, consumeScroll } from '$lib/utils/scroll';
