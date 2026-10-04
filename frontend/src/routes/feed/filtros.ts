// TYPE: Functional
// ROLE: Lógica pura de filtros/orden del feed UI-07 (URL + derivados).
// RESPONSIBILITY: Parsear y construir la query del feed (?cat&q&orden) y sus derivados.
// MAIN OPERATION: parseFeedQuery + buildFeedQuery + contarFiltros.

/** Query del feed UI-07. `cats` admite varios slugs separados por coma. */
export type FeedQuery = {
	cats: string[];
	q: string;
	orden: 'nuevas' | 'vencen-pronto';
	origen: 'todo' | 'siguiendo';
};

export const ORDENES_VALIDAS = ['nuevas', 'vencen-pronto'] as const;

/** Propósito: leer la URL (?cat=&q=&orden=&origen=) con tolerancia a legado (?categoria=). */
export const parseFeedQuery = (params: URLSearchParams): FeedQuery => {
	const raw = params.get('cat') ?? params.get('categoria') ?? '';
	const cats = raw
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);
	const sortParam = params.get('orden');
	return {
		cats,
		q: params.get('q')?.trim() ?? '',
		orden: sortParam === 'vencen-pronto' ? 'vencen-pronto' : 'nuevas',
		origen: params.get('origen') === 'siguiendo' ? 'siguiendo' : 'todo'
	};
}

/** Propósito: escribir la query preservando el resto de claves no tocadas. */
export const buildFeedQuery = (
	base: URLSearchParams,
	patch: Partial<{ cat: string | undefined; q: string | undefined; orden: string | undefined; origen: string | undefined; publicar: string | undefined }>
): string => {
	const query = new URLSearchParams(base.toString());
	for (const [key, value] of Object.entries(patch)) {
		if (value) query.set(key, value);
		else query.delete(key);
	}
	// Legado: nunca escribir `categoria` ni `zona`, solo `cat`.
	query.delete('categoria');
	query.delete('zona');
	const queryString = query.toString();
	return queryString ? `/feed?${queryString}` : '/feed';
}

/** Propósito: cuántos filtros activos hay (cats cuentan como uno + texto). */
export const contarFiltros = (query: FeedQuery): number => {
	return (query.cats.length > 0 ? 1 : 0) + (query.q ? 1 : 0);
}

/** Clave de scroll del feed UI-07 (CA-UI-07-02). */
export const SCROLL_KEY = 'posta-feed-scroll';

/** Propósito: guardar la posición Y actual para restaurarla al volver del detalle. */
export const guardarScroll = (storage: Pick<Storage, 'setItem'>, yPos: number): void => {
	storage.setItem(SCROLL_KEY, String(Math.max(0, Math.round(yPos))));
}

/** Propósito: leer y consumir la posición guardada; null si no hay nada que restaurar. */
export const consumirScroll = (storage: Pick<Storage, 'getItem' | 'removeItem'>): number | null => {
	const raw = storage.getItem(SCROLL_KEY);
	if (raw === null) return null;
	storage.removeItem(SCROLL_KEY);
	const yPos = Number(raw);
	return Number.isFinite(yPos) && yPos > 0 ? yPos : null;
}
