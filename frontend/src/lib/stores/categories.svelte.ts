// TYPE: Functional
// ROLE: Catálogo de categorías en el cliente — única fuente para tabs/selects/badges.
// RESPONSIBILITY: Cargar GET /categorias con dedupe (createResource) y exponer
//                  lookup O(1) por slug vía Map cacheado. Se expone como objeto.
// MAIN OPERATION: categorias.load() + etiquetaDe/acentoDe.

import { createResource } from '$lib/core/async.svelte';
import { categoriasApi } from '$lib/features/posts/api';
import { iconFor } from '$lib/features/posts/category-icons';
import type { IconName } from '$lib/design-system/primitives/Icon.svelte';
import type { Category } from '$lib/domain/post';

const resource = createResource<Category[]>(categoriasApi.listar);

/** Mapa slug → categoría, derivado una sola vez (O(1) real por render). */
const bySlug = $derived(new Map((resource.getData() ?? []).map((c) => [c.slug, c])));

/**
 * Color de acento con fallback neutro del tema claro único
 * — NUNCA un color hardcodeado ni verde Tailwind.
 */
const ACCENT_FALLBACK = 'var(--color-ink-600)';

/** Catálogo de categorías: carga, lista y lookups. */
export const categorias = {
	/** Lista para iterar en selects/tabs. */
	getList: (): Category[] => resource.getData() ?? [],

	/** Carga el catálogo (load-once + dedupe de concurrentes). */
	load: (): Promise<Category[] | null> => resource.load(),

	/** Fuerza refetch (tras login/logout cambia la identidad). */
	reload: (): Promise<Category[] | null> => resource.reload(),

	/** Invalida sin refetchear. */
	invalidate: (): void => resource.invalidate(),

	/** Etiqueta en español para un slug (fallback: el slug crudo). */
	etiquetaDe(slug: string): string {
		return bySlug.get(slug)?.label_es ?? slug;
	},

	/** Color de acento para un slug (fallback neutro del tema claro). */
	acentoDe(slug: string): string {
		return bySlug.get(slug)?.accent_hex ?? ACCENT_FALLBACK;
	},

	/** Alias inglés de etiquetaDe (código nuevo en inglés, RC-04). */
	labelOf(slug: string): string {
		return categorias.etiquetaDe(slug);
	},

	/** Alias inglés de acentoDe (código nuevo en inglés, RC-04). */
	accentOf(slug: string): string {
		return categorias.acentoDe(slug);
	},

	/** Icono DIS-05 para un slug (lee el `icon` del catálogo). */
	iconOf(slug: string): IconName {
		return iconFor(bySlug.get(slug)?.icon ?? '');
	}
};
