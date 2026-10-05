// TYPE: Functional
// ROLE: Lógica pura de filtros/orden del feed UI-07 (URL + derivados).
// RESPONSIBILITY: Parsear y construir la query del feed (?prop&q&orden) y sus derivados.
// MAIN OPERATION: parseFeedQuery + buildFeedQuery + contarFiltros.

/** Propiedades combinables de un post (PROP D-34–D-40). */
export const VALID_PROPS = ['mercado', 'ayuda', 'aviso', 'dialogo'] as const;
export type Property = (typeof VALID_PROPS)[number];

/** Categorías legacy (?cat=) que equivalen a cada propiedad. */
const LEGACY_SLUG_TO_PROP: Record<string, Property> = {
	'venta_oferta': 'mercado',
	'servicio': 'mercado',
	'ayuda_mutua': 'ayuda',
	'objetos_perdidos': 'ayuda',
	'alerta_reporte': 'aviso',
	'propuesta': 'aviso',
	'lugares': 'aviso'
};

/** Query del feed UI-07. `prop` filtra por una propiedad (backend ?prop=). */
export type FeedQuery = {
	prop: Property | null;
	q: string;
	orden: 'nuevas' | 'vencen-pronto';
	origen: 'todo' | 'siguiendo';
};

export const VALID_ORDERS = ['nuevas', 'vencen-pronto'] as const;

/** Propósito: leer la URL (?prop=&q=&orden=&origen=) con tolerancia a legado (?cat=/¿categoria?). */
export const parseFeedQuery = (params: URLSearchParams): FeedQuery => {
	const rawProp = params.get('prop')?.trim() ?? '';
	let prop: Property | null = (VALID_PROPS as readonly string[]).includes(rawProp)
		? (rawProp as Property)
		: null;
	if (!prop) {
		const rawLegacy = params.get('cat') ?? params.get('categoria') ?? '';
		const primero = rawLegacy
			.split(',')
			.map((s) => s.trim())
			.filter(Boolean)[0];
		if (primero)
			prop = (VALID_PROPS as readonly string[]).includes(primero)
				? (primero as Property)
				: (LEGACY_SLUG_TO_PROP[primero] ?? null);
	}
	const sortParam = params.get('orden');
	return {
		prop,
		q: params.get('q')?.trim() ?? '',
		orden: sortParam === 'vencen-pronto' ? 'vencen-pronto' : 'nuevas',
		origen: params.get('origen') === 'siguiendo' ? 'siguiendo' : 'todo'
	};
};

/** Propósito: escribir la query preservando el resto de claves no tocadas. */
export const buildFeedQuery = (
	base: URLSearchParams,
	patch: Partial<{
		prop: string | undefined;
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
	// Legado: nunca escribir `cat`, `categoria` ni `zona`, solo `prop`.
	query.delete('cat');
	query.delete('categoria');
	query.delete('zona');
	const queryString = query.toString();
	return queryString ? `/feed?${queryString}` : '/feed';
};

/** Propósito: cuántos filtros activos hay (prop cuenta como uno + texto). */
export const contarFiltros = (query: FeedQuery): number => {
	return (query.prop ? 1 : 0) + (query.q ? 1 : 0);
};

/** Scroll preservado: vive en `$lib/utils/scroll` (lo usan feed y tarjetas). */
export { SCROLL_KEY, saveScroll, consumeScroll } from '$lib/utils/scroll';
