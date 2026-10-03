// TYPE: Functional
// ROLE: Lógica pura de filtros/orden del feed UI-07 (URL + derivados).
// RESPONSIBILITY: Parsear y construir la query del feed (?cat&zona&orden) y sus derivados.
// MAIN OPERATION: parseFeedQuery + buildFeedQuery + contarFiltros + zonasActivas.

/** Query del feed UI-07. `cats` admite varios slugs separados por coma. */
export type FeedQuery = {
	cats: string[];
	zona: string;
	q: string;
	orden: 'nuevas' | 'vencen-pronto';
	origen: 'todo' | 'siguiendo';
};

export const ORDENES_VALIDAS = ['nuevas', 'vencen-pronto'] as const;

/** Propósito: leer la URL (?cat=&zona=&q=&orden=&origen=) con tolerancia a legado (?categoria=). */
export const parseFeedQuery = (params: URLSearchParams): FeedQuery => {
	const crudo = params.get('cat') ?? params.get('categoria') ?? '';
	const cats = crudo
		.split(',')
		.map((s) => s.trim())
		.filter(Boolean);
	const ordenParam = params.get('orden');
	return {
		cats,
		zona: params.get('zona')?.trim() ?? '',
		q: params.get('q')?.trim() ?? '',
		orden: ordenParam === 'vencen-pronto' ? 'vencen-pronto' : 'nuevas',
		origen: params.get('origen') === 'siguiendo' ? 'siguiendo' : 'todo'
	};
}

/** Propósito: escribir la query preservando el resto de claves no tocadas. */
export const buildFeedQuery = (
	base: URLSearchParams,
	parche: Partial<{ cat: string | undefined; zona: string | undefined; q: string | undefined; orden: string | undefined; origen: string | undefined; publicar: string | undefined }>
): string => {
	const q = new URLSearchParams(base.toString());
	for (const [k, v] of Object.entries(parche)) {
		if (v) q.set(k, v);
		else q.delete(k);
	}
	// Legado: nunca escribir `categoria`, solo `cat`.
	q.delete('categoria');
	const qs = q.toString();
	return qs ? `/feed?${qs}` : '/feed';
}

/** Propósito: cuántos filtros activos hay (cats cuentan como uno + zona + texto). */
export const contarFiltros = (f: FeedQuery): number => {
	return (f.cats.length > 0 ? 1 : 0) + (f.zona ? 1 : 0) + (f.q ? 1 : 0);
}

/** Propósito: top-5 de zonas con cantidad de postas del lote cargado. */
export const zonasActivas = (
	postas: Array<{ zone?: string | null }>,
	top = 5
): Array<{ zona: string; n: number }> => {
	const conteo = new Map<string, number>();
	for (const p of postas) {
		const z = (p.zone ?? '').trim();
		if (!z) continue;
		conteo.set(z, (conteo.get(z) ?? 0) + 1);
	}
	return [...conteo.entries()]
		.sort((a, b) => b[1] - a[1])
		.slice(0, top)
		.map(([zona, n]) => ({ zona, n }));
}

/** Clave de scroll del feed UI-07 (CA-UI-07-02). */
export const SCROLL_KEY = 'posta-feed-scroll';

/** Propósito: guardar la posición Y actual para restaurarla al volver del detalle. */
export const guardarScroll = (storage: Pick<Storage, 'setItem'>, y: number): void => {
	storage.setItem(SCROLL_KEY, String(Math.max(0, Math.round(y))));
}

/** Propósito: leer y consumir la posición guardada; null si no hay nada que restaurar. */
export const consumirScroll = (storage: Pick<Storage, 'getItem' | 'removeItem'>): number | null => {
	const crudo = storage.getItem(SCROLL_KEY);
	if (crudo === null) return null;
	storage.removeItem(SCROLL_KEY);
	const y = Number(crudo);
	return Number.isFinite(y) && y > 0 ? y : null;
}
