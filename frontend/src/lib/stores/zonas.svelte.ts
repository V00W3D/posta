// TYPE: Functional
// ROLE: Catálogo de zonas en el cliente — única fuente para ZonaBadge.
// RESPONSIBILITY: Cargar GET /zonas con dedupe (createResource) y exponer
//                  lookup O(1) por code vía Map cacheado. Se expone como objeto.
// MAIN OPERATION: zonas.load() + nombreDe.

import { createResource } from '$lib/core/async.svelte';
import { zonasApi } from '$lib/features/postas/api';
import type { Zona } from '$lib/domain/posta';

const resource = createResource<Zona[]>(zonasApi.listar);

/** Mapa code → zona, derivado una sola vez (O(1) real por render). */
const porCode = $derived(new Map((resource.data ?? []).map((z) => [z.code, z])));

/** Catálogo de zonas: carga, lista y lookups. */
export const zonas = {
	/** Lista para iterar. */
	get list(): Zona[] {
		return resource.data ?? [];
	},

	/** Carga el catálogo (load-once + dedupe de concurrentes). */
	load: (): Promise<Zona[] | null> => resource.load(),

	/** Fuerza refetch. */
	reload: (): Promise<Zona[] | null> => resource.reload(),

	/** Nombre largo para un code (null si el code no está en el catálogo). */
	nombreDe(code: string): string | null {
		return porCode.get(code)?.name ?? null;
	}
};
