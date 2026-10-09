// TYPE: Functional
// ROLE: Catálogo de canales en el cliente — única fuente para tabs/selects.
// RESPONSIBILITY: Cargar GET /canales con dedupe (createResource) y exponer
//                  lookup O(1) por slug vía Map cacheado. Se expone como objeto.
// MAIN OPERATION: canales.load() + labelOf.

import { createResource } from '$lib/core/async.svelte';
import { canalesApi } from '$lib/features/posts/api';
import type { CanalInfo } from '$lib/domain/post';

const resource = createResource<CanalInfo[]>(canalesApi.list);

/** Mapa slug → canal, derivado una sola vez (O(1) real por render). */
const bySlug = $derived(new Map((resource.getData() ?? []).map((c) => [c.slug, c])));

/** Catálogo de canales: carga, lista y lookups. */
export const canales = {
	/** Lista para iterar en selects/tabs. */
	getList: (): CanalInfo[] => resource.getData() ?? [],

	/** Carga el catálogo (load-once + dedupe de concurrentes). */
	load: (): Promise<CanalInfo[] | null> => resource.load(),

	/** Fuerza refetch (tras login/logout cambia la identidad). */
	reload: (): Promise<CanalInfo[] | null> => resource.reload(),

	/** Invalida sin refetchear. */
	invalidate: (): void => resource.invalidate(),

	/** Etiqueta en español para un slug (fallback: el slug crudo). */
	labelOf(slug: string): string {
		return bySlug.get(slug)?.label_es ?? slug;
	}
};
