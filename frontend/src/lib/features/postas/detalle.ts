// TYPE: Functional
// ROLE: Lógica pura del detalle de posta (UI-08)
// RESPONSIBILITY: Migas, relacionados y redirección post-login del detalle
// MAIN OPERATION: migasDe, masDelAutor, parecidas, redireccionLogin

import type { Posta } from '$lib/domain/posta';

/** Miga del detalle: Feed › Categoría › Título (título recortado a 40). */
export function migasDe(p: Pick<Posta, 'categoria' | 'titulo'>): string[] {
	const t = p.titulo.length > 40 ? `${p.titulo.slice(0, 40)}…` : p.titulo;
	return ['Feed', p.categoria, t];
}

/** Hasta 3 del mismo autor (excluye la actual), ordenadas por fecha. */
export function masDelAutor(todas: Posta[], actual: Posta): Posta[] {
	return todas
		.filter((p) => p.author_id === actual.author_id && p.id !== actual.id)
		.slice(0, 3);
}

/** Hasta 3 parecidas: misma categoría y zona, de otro autor, excluye la actual. */
export function parecidas(todas: Posta[], actual: Posta): Posta[] {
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
export function redireccionLogin(id: string): string {
	return `/login?redirect=${encodeURIComponent(`/postas/${id}`)}`;
}
