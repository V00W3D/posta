// TYPE: Functional
// ROLE: Catálogo de zonas en el cliente — única fuente para ZonaBadge.
// RESPONSIBILITY: Cargar GET /zonas con dedupe (createResource) y exponer
//                  lookup O(1) por code vía Map cacheado. Se expone como objeto.
// MAIN OPERATION: zonas.load() + nombreDe.

import { createResource } from '$lib/core/async.svelte';
import { zonasApi } from '$lib/features/postas/api';
import type { Zona } from '$lib/domain/posta';

const resource = createResource<Zona[]>(zonasApi.listar);

/** Mapa code → zona y nombre → zona, derivados una sola vez (O(1) real por render). */
const porCode = $derived(new Map((resource.getData() ?? []).map((z) => [z.code, z])));
const porNombre = $derived(new Map((resource.getData() ?? []).map((z) => [z.name, z])));

/** Catálogo de zonas: carga, lista y lookups. */
export const zonas = {
	/** Lista para iterar. */
	getList: (): Zona[] => resource.getData() ?? [],

	/** Carga el catálogo (load-once + dedupe de concurrentes). */
	load: (): Promise<Zona[] | null> => resource.load(),

	/** Fuerza refetch. */
	reload: (): Promise<Zona[] | null> => resource.reload(),

	/** Nombre largo para un code (null si el code no está en el catálogo). */
	nombreDe(code: string): string | null {
		return porCode.get(code)?.name ?? null;
	},

	/** País ISO-2 para un code (null si no está en el catálogo). */
	paisDe(code: string): string | null {
		return porCode.get(code)?.country ?? null;
	},

	/**
	 * Code para un nombre del catálogo, o el valor si ya es un code.
	 * Null si no figura (texto libre del vecino).
	 */
	codigoDe(zone: string): string | null {
		return porNombre.get(zone)?.code ?? (porCode.has(zone) ? zone : null);
	}
};
