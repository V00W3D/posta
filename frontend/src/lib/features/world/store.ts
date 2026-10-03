// TYPE: Functional
// ROLE: Lógica pura de la tarjeta de tienda del perfil (UI-46)
// RESPONSIBILITY: Día de hoy en horario, enlace al mapa para la dirección y texto de contadores
// MAIN OPERATION: indiceLineaHoy (línea del horario que toca hoy)

/** Abreviaturas de día que valida el backend (PERF-06: lun..dom). */
export const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'] as const;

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

// Propósito: la dirección de la tienda lleva al mapa con esa búsqueda.
// Qué falla si: dirección vacía. Efecto: null y la vista muestra texto plano.
/** URL del mapa buscando la dirección, o null si no hay dirección. */
export const urlMapaPara = (direccion: string | null): string | null => {
	if (!direccion?.trim()) return null;
	return `/mapa?q=${encodeURIComponent(direccion.trim())}`;
}

// Propósito: una sola frase de contadores "42 postas · 318 seguidores · 120 seguidos".
// Qué falla si: números ausentes. Efecto: 0, lo que el visor puede ver según contarRed.
/**
 * Frase de contadores del perfil ("N postas · N seguidores · N seguidos").
 * @param posts Cantidad de postas (null → 0).
 * @param followers Seguidores (null → 0).
 * @param following Seguidos (null → 0).
 * @returns Frase lista para mostrar.
 */
/** Símbolo exportado `textContadores`. */
export const textContadores = (posts: number | null, followers: number | null, following: number | null): string => {
	return `${posts ?? 0} postas · ${followers ?? 0} seguidores · ${following ?? 0} seguidos`;
}
