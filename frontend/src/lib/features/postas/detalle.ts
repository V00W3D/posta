// TYPE: Functional
// ROLE: Lógica pura del detalle de posta (UI-08)
// RESPONSIBILITY: Migas, relacionados y redirección post-login del detalle
// MAIN OPERATION: migasDe, masDelAutor, parecidas, redireccionLogin

import type { Posta } from '$lib/domain/posta';

/** Miga del detalle: Feed › Categoría › Título (título recortado a 40). */
export const migasDe = (p: Pick<Posta, 'categoria' | 'titulo'>): string[] => {
	const t = p.titulo.length > 40 ? `${p.titulo.slice(0, 40)}…` : p.titulo;
	return ['Feed', p.categoria, t];
}

/** Hasta 3 del mismo autor (excluye la actual), ordenadas por fecha. */
export const masDelAutor = (todas: Posta[], actual: Posta): Posta[] => {
	return todas
		.filter((p) => p.author_id === actual.author_id && p.id !== actual.id)
		.slice(0, 3);
}

/** Hasta 3 parecidas: misma categoría y zona, de otro autor, excluye la actual. */
export const parecidas = (todas: Posta[], actual: Posta): Posta[] => {
	return todas
		.filter(
			(p) =>
				p.id !== actual.id &&
				p.categoria === actual.categoria &&
				p.author_id !== actual.author_id
		)
		.slice(0, 3);
}

/** Destino de login para una acción sin sesión desde el detalle. */
export const redireccionLogin = (id: string): string => {
	return `/login?redirect=${encodeURIComponent(`/postas/${id}`)}`;
}

/** Filas de la sección Adhesiones (UI-43): solo los verbos de la categoría, con su conteo. */
export const filasAdhesion = (
	categoria: string,
	conteos: Record<string, number>,
	verbos: (categoria: string) => readonly string[]
): Array<{ tipo: string; conteo: number }> => {
	return verbos(categoria).map((tipo) => ({ tipo, conteo: conteos[tipo] ?? 0 }));
}

/** Arma el payload de adhesión: verbo válido de la categoría; monto solo con `ofrecer`. */
export const armarAdhesionPayload = (
	tipo: string,
	categoria: string,
	monto: string | undefined,
	esVerbo: (categoria: string, tipo: string) => boolean
): { tipo: string; monto?: string } | { error: string } => {
	if (!esVerbo(categoria, tipo)) return { error: `«${tipo}» no vale para esta posta` };
	const m = (monto ?? '').trim();
	if (tipo !== 'ofrecer' && m) return { error: 'El monto solo vale con ofrecer' };
	if (tipo === 'ofrecer' && !m) return { tipo };
	return m ? { tipo, monto: m } : { tipo };
}
