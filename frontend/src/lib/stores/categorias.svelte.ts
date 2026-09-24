// TYPE: Functional
// ROLE: Catálogo de categorías en el cliente — única fuente para tabs/selects/badges.
// RESPONSIBILITY: Cargar GET /categorias con dedupe (createResource) y exponer
//                  lookup O(1) por slug vía Map cacheado. Se expone como objeto.
// MAIN OPERATION: categorias.load() + etiquetaDe/acentoDe.

import { createResource } from '$lib/core/async.svelte';
import { categoriasApi } from '$lib/features/postas/api';
import type { Categoria } from '$lib/domain/posta';

const resource = createResource<Categoria[]>(categoriasApi.listar);

/** Mapa slug → categoría, derivado una sola vez (O(1) real por render). */
const porSlug = $derived(new Map((resource.data ?? []).map((c) => [c.slug, c])));

/**
 * Color de acento con fallback neutro que respeta el tema activo
 * (claro/oscuro) — NUNCA un color hardcodeado ni verde Tailwind.
 */
const ACCENT_FALLBACK = 'var(--color-ink-600)';

/** Catálogo de categorías: carga, lista y lookups. */
export const categorias = {
	/** Lista para iterar en selects/tabs. */
	get list(): Categoria[] {
		return resource.data ?? [];
	},

	/** Carga el catálogo (load-once + dedupe de concurrentes). */
	load: (): Promise<Categoria[] | null> => resource.load(),

	/** Fuerza refetch (tras login/logout cambia la identidad). */
	reload: (): Promise<Categoria[] | null> => resource.reload(),

	/** Invalida sin refetchear. */
	invalidate: (): void => resource.invalidate(),

	/** Etiqueta en español para un slug (fallback: el slug crudo). */
	etiquetaDe(slug: string): string {
		return porSlug.get(slug)?.label_es ?? slug;
	},

	/** Color de acento para un slug (fallback neutro por tema). */
	acentoDe(slug: string): string {
		return porSlug.get(slug)?.accent_hex ?? ACCENT_FALLBACK;
	}
};
