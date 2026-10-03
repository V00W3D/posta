// TYPE: Functional
// ROLE: Búsqueda del mapa en el cliente (tipos, cámara y contador).
// RESPONSIBILITY: Tipar el resultado de GET /mapa/buscar y centrar la cámara.
// MAIN OPERATION: viajarACaja calcula la cámara que centra un plot.

import type { Camara } from '$lib/features/world/camara';
import { ISO_TH, ISO_TW } from '$lib/features/world/ciudad';

/** Un resultado agrupado por caja (una fila por ocupante). */
export type ResultadoCaja = {
	plot: { x: number; y: number } | null;
	ocupante: string;
	n_coincidencias: number;
	top_postas: Array<{ id: string; titulo: string }>;
}

/** Respuesta de GET /mapa/buscar. */
export type BusquedaMapa = {
	resultados: ResultadoCaja[];
	n_postas: number;
	n_cajas: number;
}

/** Propósito: llevar la cámara hasta la caja elegida. Decide el centro exacto
 *  del plot en mundo iso. Qué falla si: descentra el hit-test. Efecto: cámara nueva. */
export const viajarACaja = (plot: { x: number; y: number }): Camara => {
	return { x: plot.x + 0.5, y: plot.y + 0.5 };
}

/** Centro en píxeles de mundo de un plot (para asertar cámara en tests). */
export const centroMundo = (plot: { x: number; y: number }): { sx: number; sy: number } => {
	const cx = plot.x + 0.5;
	const cy = plot.y + 0.5;
	return { sx: (cx - cy) * (ISO_TW / 2), sy: (cx + cy) * (ISO_TH / 2) };
}

/** Contador «12 postas en 5 cajas» (singulares incluidos). */
export const contadorBusqueda = (nPostas: number, nCajas: number): string => {
	const p = nPostas === 1 ? '1 posta' : `${nPostas} postas`;
	const c = nCajas === 1 ? '1 caja' : `${nCajas} cajas`;
	return `${p} en ${c}`;
}
