// TYPE: Functional
// ROLE: Geometría de dibujo iso (manzana → rombo en pantalla).
// RESPONSIBILITY: Solo calcular posición y tamaño de cada manzana/lote.
// MAIN OPERATION: geometriaCaja (centro y semiejes de una celda de grilla).

import { ISO_TH, ISO_TW, MANZANA, isoProyecta, manzanaCaja } from '$lib/features/world/ciudad';
import type { Camara } from '$lib/features/world/camara';

/** Propósito: una celda de grilla → centro y semiejes en pantalla. Qué falla si: diverge del hit-test. Efecto: números listos para rombo/prisma. */
export const geometriaCaja = (
	mx: number,
	my: number,
	cam: Camara,
	zoom: number,
	w: number,
	h: number
): { x: number; y: number; hw: number; hd: number } => {
	const c = manzanaCaja(mx, my);
	const fw = c.w / MANZANA;
	const fd = c.h / MANZANA;
	const fx = mx + c.dx / MANZANA + fw / 2;
	const fy = my + c.dy / MANZANA + fd / 2;
	const p = isoProyecta(fx - cam.x, fy - cam.y);
	const x = p.x * zoom + w / 2;
	const y = p.y * zoom + h / 2 + 60;
	const hw = ((fw + fd) / 2) * (ISO_TW / 2) * zoom;
	const hd = ((fw + fd) / 2) * (ISO_TH / 2) * zoom;
	return { x, y, hw, hd };
}
