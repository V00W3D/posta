// TYPE: Functional
// ROLE: Cámara iso del mapa (posición y rectángulo visible).
// RESPONSIBILITY: Solo convertir cámara+zoom+viewport en rectángulo de grilla.
// MAIN OPERATION: rectVisible (ventana de mundo a rectángulo de celdas).

import { ISO_TH, ISO_TW } from '$lib/features/world/ciudad';

/** Cámara en px de mundo iso. */
export type Camara = {
	x: number;
	y: number;
}

/** Rectángulo de celdas enteras [x0..x1, y0..y1]. */
export type Rect = {
	x0: number;
	y0: number;
	x1: number;
	y1: number;
}

/** Propósito: ventana visible en mundo → rect de grilla con margen. Decide el área a pedir al backend. Qué falla si: pide de más (lento) o de menos (huecos). Efecto: rect entero con margen de 1. */
export const rectVisible = (cam: Camara, zoom: number, w: number, h: number, margen = 1): Rect => {
	const tw = ISO_TW * zoom;
	const th = ISO_TH * zoom;
	const inv = (sx: number, sy: number) => ({ x: sy / th + sx / tw, y: sy / th - sx / tw });
	const ox = w / 2 - (cam.x - cam.y) * (tw / 2);
	const oy = h / 2 - (cam.x + cam.y) * (th / 2) + 60;
	const esq = [
		inv(-ox, -oy - 200),
		inv(w - ox, -oy - 200),
		inv(-ox, h - oy + 100),
		inv(w - ox, h - oy + 100)
	];
	const xs = esq.map((e) => e.x + cam.x);
	const ys = esq.map((e) => e.y + cam.y);
	return {
		x0: Math.floor(Math.min(...xs)) - margen,
		y0: Math.floor(Math.min(...ys)) - margen,
		x1: Math.ceil(Math.max(...xs)) + margen,
		y1: Math.ceil(Math.max(...ys)) + margen
	};
}

/** Propósito: mover la cámara con un delta de pantalla usando la inversa iso. Qué falla si: el paneo va al revés. Efecto: cámara nueva sin mutar. */
export const paneo = (cam: Camara, dx: number, dy: number): Camara => {
	const syc = dy;
	const wx = syc / ISO_TH + dx / ISO_TW;
	const wy = syc / ISO_TH - dx / ISO_TW;
	return { x: cam.x - wx, y: cam.y - wy };
}

/** Umbral bajo el cual la inercia se considera frenada (mundo/cuadro). */
export const UMBRAL_INERCIA = 0.002;

/** Propósito: un cuadro de inercia tras soltar; con movimiento reducido frena en seco. Qué falla si: la cámara deriva tras un click. Efecto: cámara y velocidad nuevas; `activa=false` frena. */
export const avanzarInercia = (
	cam: Camara,
	vel: { x: number; y: number },
	friccion: number,
	reducido: boolean
): { cam: Camara; vel: { x: number; y: number }; activa: boolean } => {
	if (reducido) return { cam, vel: { x: 0, y: 0 }, activa: false };
	const v = { x: vel.x * friccion, y: vel.y * friccion };
	if (Math.abs(v.x) < UMBRAL_INERCIA && Math.abs(v.y) < UMBRAL_INERCIA)
		return { cam, vel: { x: 0, y: 0 }, activa: false };
	return { cam: { x: cam.x + v.x, y: cam.y + v.y }, vel: v, activa: true };
}
