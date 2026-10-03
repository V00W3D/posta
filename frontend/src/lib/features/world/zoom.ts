// TYPE: Functional
// ROLE: Zoom centrado en el cursor para el mapa iso.
// RESPONSIBILITY: Solo calcular zoom y cámara que fijan el mundo bajo el cursor.
// MAIN OPERATION: aplicarZoom (zoom+cam nuevos; sin DOM ni animación).

import { isoInverse } from '$lib/features/world/ciudad';
import type { Camara } from '$lib/features/world/camara';

/** Zoom mínimo del mapa iso (MAPA-06). */
export const ZOOM_MIN = 0.3;
/** Zoom máximo del mapa iso (MAPA-06). */
export const ZOOM_MAX = 4;
/** Zoom bajo el cual se dibujan cajas sin foto ni texto. */
export const ZOOM_SIMPLE = 0.8;

/** Propósito: acotar un zoom a los límites de MAPA-06 (0.3–4). Qué falla si: el lienzo se pierde o se pixela. Efecto: zoom dentro del rango. */
export const clampZoom = (z: number): number => {
	return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
}

/** Propósito: acerca/aleja fijando el mundo bajo el cursor. Qué falla si: el punto bajo el cursor se desplaza. Efecto: zoom acotado + cámara compensada. */
export const applyZoom = (
	cam: Camara,
	zoom: number,
	cursorX: number,
	cursorY: number,
	w: number,
	h: number,
	factor: number
): { cam: Camara; zoom: number } => {
	const worldOf = (px: number, py: number, z: number) => {
		const inv = isoInverse((px - w / 2) / z, (py - h / 2 - 60) / z);
		return { x: inv.x + cam.x, y: inv.y + cam.y };
	};
	const before = worldOf(cursorX, cursorY, zoom);
	const meta = clampZoom(zoom * factor);
	if (meta === zoom) return { cam, zoom };
	const inv = isoInverse((cursorX - w / 2) / meta, (cursorY - h / 2 - 60) / meta);
	return { cam: { x: before.x - inv.x, y: before.y - inv.y }, zoom: meta };
}