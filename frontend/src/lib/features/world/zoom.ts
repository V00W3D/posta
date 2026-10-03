// TYPE: Functional
// ROLE: Zoom centrado en el cursor para el mapa iso.
// RESPONSIBILITY: Solo calcular zoom y cámara que fijan el mundo bajo el cursor.
// MAIN OPERATION: aplicarZoom (zoom+cam nuevos; sin DOM ni animación).

import { isoInversa } from '$lib/features/world/ciudad';
import type { Camara } from '$lib/features/world/camara';

export const ZOOM_MIN = 0.3;
export const ZOOM_MAX = 4;
/** Zoom bajo el cual se dibujan cajas sin foto ni texto. */
export const ZOOM_SIMPLE = 0.8;

/** Propósito: acotar un zoom a los límites de MAPA-06 (0.3–4). Qué falla si: el lienzo se pierde o se pixela. Efecto: zoom dentro del rango. */
export const acotarZoom = (z: number): number => {
	return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, z));
}

/** Propósito: acerca/aleja fijando el mundo bajo el cursor. Qué falla si: el punto bajo el cursor se desplaza. Efecto: zoom acotado + cámara compensada. */
export const aplicarZoom = (
	cam: Camara,
	zoom: number,
	cursorX: number,
	cursorY: number,
	w: number,
	h: number,
	factor: number
): { cam: Camara; zoom: number } => {
	const mundoDe = (px: number, py: number, z: number) => {
		const inv = isoInversa((px - w / 2) / z, (py - h / 2 - 60) / z);
		return { x: inv.x + cam.x, y: inv.y + cam.y };
	};
	const antes = mundoDe(cursorX, cursorY, zoom);
	const meta = acotarZoom(zoom * factor);
	if (meta === zoom) return { cam, zoom };
	const inv = isoInversa((cursorX - w / 2) / meta, (cursorY - h / 2 - 60) / meta);
	return { cam: { x: antes.x - inv.x, y: antes.y - inv.y }, zoom: meta };
}