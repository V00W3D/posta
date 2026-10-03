// TYPE: Functional
// ROLE: Carga de parcelas por rectángulo visible con debounce y cancelación.
// RESPONSIBILITY: Solo pedir el rect visible, cachear por chunk y cancelar lo viejo.
// MAIN OPERATION: cargarRect (pide chunks faltantes; abort anterior gana el nuevo).

import type { Rect } from '$lib/features/world/camara';
import type { Parcela } from '$lib/features/world/api';

export const CHUNK = 4;
export const DEBOUNCE_MS = 150;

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
	try {
		const lote = await pedir(rect, senialNueva);
		if (senialNueva.aborted) return { parcelas: [], abortada: true };
		for (const k of faltan) cache.set(k, []);
		// Reparte lo recibido por chunk para reutilizar al mover poco.
		const porChunk = new Map<string, Parcela[]>();
		for (const pl of lote) {
			const k = chunkDe(pl.plot.x, pl.plot.y);
			const arr = porChunk.get(k) ?? [];
			arr.push(pl);
			porChunk.set(k, arr);
		}
		for (const [k, v] of porChunk) cache.set(k, v);
		return { parcelas: [...cache.values()].flat(), abortada: false };
	} catch (e) {
		if (e instanceof DOMException && e.name === 'AbortError') return { parcelas: [], abortada: true };
		throw e;
	}
}
