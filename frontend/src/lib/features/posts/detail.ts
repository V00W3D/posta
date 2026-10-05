// TYPE: Functional
// ROLE: Lógica pura del detalle de posta (UI-08)
// RESPONSIBILITY: Relacionados del autor y redirección post-login del detalle
// MAIN OPERATION: masDelAutor, redireccionLogin, responseRows

import type { Post } from '$lib/domain/post';
import { verbsOfProperties } from 'posta-shared';

/** Hasta 3 del mismo autor (excluye la actual), ordenadas por fecha. */
export const moreFromAuthor = (todas: Post[], actual: Post): Post[] => {
	return todas
		.filter((p) => p.author_id === actual.author_id && p.id !== actual.id)
		.slice(0, 3);
}

/** Destino de login para una acción sin sesión desde el detalle inline. */
export const loginRedirect = (id: string): string => {
	return `/login?redirect=${encodeURIComponent(`/feed?post=${id}`)}`;
}

/** Filas de la sección Adhesiones (UI-43): verbos de las propiedades, fallback a categoría. */
export const responseRows = (
	category: string,
	counts: Record<string, number>,
	verbos: (category: string) => readonly string[],
	propiedades: readonly string[] = []
): Array<{ type: string; count: number }> => {
	const known = propiedades.length > 0 ? verbsOfProperties(propiedades) : verbos(category);
	return known.map((type) => ({ type, count: counts[type] ?? 0 }));
}

/** Arma el payload de adhesión: verbo válido de la categoría; monto solo con `ofrecer`. */
export const buildResponsePayload = (
	type: string,
	category: string,
	monto: string | undefined,
	esVerbo: (category: string, tipo: string) => boolean
): { tipo: string; monto?: string } | { error: string } => {
	if (!esVerbo(category, type)) return { error: `«${type}» no vale para esta posta` };
	const m = (monto ?? '').trim();
	if (type !== 'ofrecer' && m) return { error: 'El monto solo vale con ofrecer' };
	if (type === 'ofrecer' && !m) return { tipo: type };
	return m ? { tipo: type, monto: m } : { tipo: type };
}
