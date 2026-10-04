// TYPE: Functional
// ROLE: Carga de parcelas por rectángulo visible con debounce y cancelación.
// RESPONSIBILITY: Solo pedir el rect visible, cachear por chunk y cancelar lo viejo.
// MAIN OPERATION: cargarRect (pide chunks faltantes; abort anterior gana el nuevo).

import type { Rect } from '$lib/features/world/camara';
import type { Parcela } from '$lib/features/world/api';

/** Lado del chunk de caché de parcelas (4×4 parcelas por chunk). */
export const CHUNK = 4;
/** Lado máximo del tramo pedido al backend (20×20 = 400 celdas, tope del contrato). */
export const TILE = 20;
/** Espera en ms antes de pedir parcelas al mover el mapa. */
export const DEBOUNCE_MS = 150;

/**
 * Clave de chunk "cx,cy" para una parcela.
 * @param x Coordenada x de la parcela.
 * @param y Coordenada y de la parcela.
 * @returns Clave del chunk.
 */
/** Símbolo exportado `chunkDe`. */
export const chunkDe = (x: number, y: number): string => {
	return `${Math.floor(x / CHUNK)},${Math.floor(y / CHUNK)}`;
}

/** Chunks que toca el rect. */
export const chunksDeRect = (r: Rect): string[] => {
	const out = new Set<string>();
	for (let x = r.x0; x <= r.x1; x++) for (let y = r.y0; y <= r.y1; y++) out.add(chunkDe(x, y));
	return [...out];
}

/** Propósito: pedir solo chunks sin caché del rect, cancelando lo anterior. Qué falla si: una petición vieja pisa a una nueva. Efecto: parcelas nuevas + caché actualizada; AbortError se ignora. */
export const cargarRect = async (
	rect: Rect,
	cache: Map<string, Parcela[]>,
	pedir: (r: Rect, signal: AbortSignal) => Promise<Parcela[]>,
	senialPrevia: AbortSignal | null,
	senialNueva: AbortSignal
): Promise<{ parcelas: Parcela[]; abortada: boolean }> => {
	void senialPrevia;
	const faltan = chunksDeRect(rect).filter((k) => !cache.has(k));
	if (faltan.length === 0) return { parcelas: [...cache.values()].flat(), abortada: false };
	// Propósito: partir el rect en tramos de ≤400 celdas (tope de GET /world/plots).
	// Qué falla si: un tramo supera el tope (400 del backend). Efecto: 1 tramo o más.
	const missing = new Set(faltan);
	const tiles: Rect[] = [];
	for (let x0 = rect.x0; x0 <= rect.x1; x0 += TILE) {
		for (let y0 = rect.y0; y0 <= rect.y1; y0 += TILE) {
			const tile: Rect = {
				x0,
				y0,
				x1: Math.min(x0 + TILE - 1, rect.x1),
				y1: Math.min(y0 + TILE - 1, rect.y1)
			};
			if (chunksDeRect(tile).some((k) => missing.has(k))) tiles.push(tile);
		}
	}
	try {
		const lotes = await Promise.all(tiles.map((tile) => pedir(tile, senialNueva)));
		const lote = lotes.flat();
		if (senialNueva.aborted) return { parcelas: [], abortada: true };
		for (const k of faltan) cache.set(k, []);
		// Reparte lo recibido por chunk para reutilizar al mover poco.
		const byChunk = new Map<string, Parcela[]>();
		for (const pl of lote) {
			const k = chunkDe(pl.plot.x, pl.plot.y);
			const arr = byChunk.get(k) ?? [];
			arr.push(pl);
			byChunk.set(k, arr);
		}
		for (const [k, v] of byChunk) cache.set(k, v);
		return { parcelas: [...cache.values()].flat(), abortada: false };
	} catch (e) {
		if (e instanceof DOMException && e.name === 'AbortError') return { parcelas: [], abortada: true };
		throw e;
	}
}
