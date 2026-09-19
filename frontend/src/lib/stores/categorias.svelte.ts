// TYPE: Functional
// ROLE: Catálogo de categorías en el cliente — única fuente para tabs/selects/badges.
// RESPONSIBILITY: Cargar GET /categorias con dedupe (createResource) y exponer
//                  lookup O(1) por slug vía Map. Se expone como objeto.
// MAIN OPERATION: categorias.load() + labelDe/accentDe/bySlug.

import { createResource } from '$lib/core/async.svelte';
import { categoriasApi } from '$lib/features/carteles/api';
import type { Categoria } from '$lib/domain/cartel';

const resource = createResource<Categoria[]>(categoriasApi.listar);

/** Mapa slug → categoría (O(1) por render en vez de `.find`). */
function bySlugMap(list: Categoria[] | null): Map<string, Categoria> {
	return new Map((list ?? []).map((c) => [c.slug, c]));
}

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

	/** `true` cuando el catálogo ya se cargó. */
	get loaded(): boolean {
		return resource.data !== null;
	},

	/** Error de la última carga, o `null`. */
	get error(): string | null {
		return resource.error;
	},

	/** Carga el catálogo (load-once + dedupe de concurrentes). */
	load: (): Promise<Categoria[] | null> => resource.load(),

	/** Fuerza recarga. */
	reload: (): Promise<Categoria[] | null> => resource.reload(),

	/** Label en español para un slug (fallback: el slug crudo). */
	labelDe(slug: string): string {
		return bySlugMap(resource.data).get(slug)?.label_es ?? slug;
	},

	/** Color de acento para un slug (fallback neutro por tema). */
	accentDe(slug: string): string {
		return bySlugMap(resource.data).get(slug)?.accent_hex ?? ACCENT_FALLBACK;
	},

	/** Categoría por slug; undefined si no está cargada o no existe. */
	bySlug(slug: string): Categoria | undefined {
		return bySlugMap(resource.data).get(slug);
	}
};
