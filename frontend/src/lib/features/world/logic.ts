// TYPE: Functional
// ROLE: Social graph: ties, requests, attributes and store.
// RESPONSIBILITY: Follow state, requests, attributes, shop and network list.
// DEFINES: ver marcadores por bloque.
import type { RenglonRed } from '$lib/features/world/api';
import { ATTRIBUTE_LIMITS } from '../../contracts/limits.ts';

// ── red.ts:  Lógica pura de la UI de red (UI-16) — filtro y etiquetas. ──
/** Propósito: filtro local del buscador fijo; compara username y bio sin
 *  distinguir mayúsculas. Vacío devuelve todo. Si falla, muestra todo. */
export const filtrarRed = (rows: RenglonRed[], consulta: string): RenglonRed[] => {
	const q = consulta.trim().toLowerCase();
	if (!q) return rows;
	return rows.filter(
		(f) =>
			f.username.toLowerCase().includes(q) || (f.bio ?? '').toLowerCase().includes(q)
	);
}

/** Propósito: texto del buscador con el total ya cargado ("Buscar entre N …"). */
export const textBuscadorRed = (lado: 'seguidores' | 'seguidos', total: number): string => {
	const qué = lado === 'seguidores' ? 'seguidores' : 'seguidos';
	return total > 0 ? `Buscar entre ${total} ${qué}` : `Buscar ${qué}`;
}

// ── requests.ts:  Lógica pura de solicitudes de seguimiento (UI-27). ──
/** Quita el username resuelto (aceptado o rechazado); el total es length sin recargar. */
export const quitarResuelta = (pendientes: string[], username: string): string[] => {
	return pendientes.filter((u) => u !== username);
}

// ── vinculo.ts:  Etiqueta del botón de vínculo con una cuenta (UI-45). ──
/** Estado que devuelve GET /usuarios/:username/vinculo. */
export type RelationshipStatus = 'sigue' | 'pendiente' | 'ninguno' | string;

/** Etiqueta del botón según el estado real del vínculo (UI-45 CD). */
export const labelVinculo = (status: RelationshipStatus): 'Seguir' | 'Siguiendo' | 'Solicitado' => {
	if (status === 'sigue') return 'Siguiendo';
	if (status === 'pendiente') return 'Solicitado';
	return 'Seguir';
}

// ── attributes.ts:  Tipos del editor de atributos (el formulario valida con $lib/contracts). ──
/** Un par clave/valor con visibilidad propia. */
export type AttributeEdit = {
	clave: string;
	valor: string;
	visible: boolean;
}

/** Tope del editor (re-export del límite único; MyData lo usa para el cupo). */
export const MAX_ATTRIBUTES = ATTRIBUTE_LIMITS.set.max;

// ── store.ts:  Lógica pura de la tarjeta de tienda del perfil (UI-46) ──
/** Abreviatura del día de una fecha (getDay: 0=domingo). */
export const abreviaturaHoy = (fecha: Date = new Date()): string => {
	const porGetDay = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];
	return porGetDay[fecha.getDay()] ?? 'lun';
}

// Propósito: resaltar en la tarjeta solo la línea del horario de hoy.
// Qué falla si: horario vacío o sin la abreviatura de hoy. Efecto: -1, sin resaltado.
/** Índice de la línea del horario que menciona hoy, o -1 si ninguna. */
export const indiceLineaHoy = (horario: string | null, fecha: Date = new Date()): number => {
	if (!horario?.trim()) return -1;
	const hoy = abreviaturaHoy(fecha);
	const lineas = horario.split('\n');
	return lineas.findIndex((l) => l.toLowerCase().includes(hoy));
}

// Propósito: la dirección de la tienda lleva al feed con esa búsqueda.
// Qué falla si: dirección vacía. Efecto: null y la vista muestra texto plano.
/** URL del feed buscando la dirección, o null si no hay dirección. */
export const urlMapaPara = (direccion: string | null): string | null => {
	if (!direccion?.trim()) return null;
	return `/feed?q=${encodeURIComponent(direccion.trim())}`;
}
