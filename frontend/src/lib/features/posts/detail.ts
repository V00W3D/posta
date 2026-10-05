// TYPE: Functional
// ROLE: Lógica pura del detalle de posta (UI-08)
// RESPONSIBILITY: Relacionados del autor y redirección post-login del detalle
// MAIN OPERATION: redireccionLogin, responseRows

import { verbsOfProperties } from '../../contracts/verbs.ts';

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
