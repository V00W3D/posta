// TYPE: Functional
// ROLE: Catálogo de categorías en el cliente — única fuente para tabs/selects/badges.
// RESPONSIBILITY: Cargar GET /categorias una sola vez y exponer lookup por slug.
// MAIN OPERATION: cargarCategorias() (idempotente) + helpers labelDe/accentDe.

import { listarCategorias, type Categoria } from '$lib/features/carteles/api';

let categorias = $state<Categoria[]>([]);
let cargadas = $state(false);
let errorCarga = $state<string | null>(null);

/** Carga el catálogo desde el backend una sola vez (idempotente). */
export async function cargarCategorias(): Promise<void> {
	if (cargadas) return;
	errorCarga = null;
	try {
		categorias = await listarCategorias();
		cargadas = true;
	} catch (e) {
		errorCarga = e instanceof Error ? e.message : 'Error al cargar categorías';
	}
}

/** Lista de categorías para iterar en selects/tabs. */
export function getCategorias(): Categoria[] {
	return categorias;
}

/** Label en español para un slug dado (fallback: el slug crudo). */
export function labelDe(slug: string): string {
	return categorias.find((c) => c.slug === slug)?.label_es ?? slug;
}

/** Color accent para un slug dado (fallback: verde Posta). */
export function accentDe(slug: string): string {
	return categorias.find((c) => c.slug === slug)?.accent_hex ?? '#166534';
}

/** Busca una categoría por su slug; undefined si no está cargada o no existe. */
export function getCategoriaBySlug(slug: string): Categoria | undefined {
	return categorias.find((c) => c.slug === slug);
}
