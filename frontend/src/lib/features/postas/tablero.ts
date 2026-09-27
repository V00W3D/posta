// TYPE: Functional
// ROLE: Posiciones del tablero libre — siembra desordenada y límites.
// RESPONSIBILITY: Solo calcular x/y iniciales y acotar al paño.
// MAIN OPERATION: posicionInicial.
// NOTA: z es orden local por último tocado (frente en TableroPapelitos
// manda sobre la pila); la pila solo ordena al resto por antigüedad.
import { anchoPapelDe, TAMANO_POR_CATEGORIA } from '$lib/features/postas/papel';
export { TAMANO_POR_CATEGORIA };

/** Ancho del papelito según su categoría (reexport testeable del canon de papel). */
export function anchoPapel(categoria: string): number {
	return anchoPapelDe(categoria);
}

/** Tope blando de pila: más de esto colapsa a "fajo gordo". */
export const TOPE_PILA = 12;

/** Ancho fijo del papelito (px); el alto real lo mide el nodo (fallback 300). */
export const PAPEL_W = 320;
export const PAPEL_H_FALLBACK = 300;

/** Ancho/alto del papelito y paso de la tira horizontal (px). */
export const TABLERO = { w: 320, gapX: 420, gapY: 420, filas: 1 } as const;

/** Alto útil del paño visible (px): el backend acepta y hasta 5000 pero
 *  el tablón muestra esta franja; siembra, minimapa y cámara lo usan. */
export const ALTO_MAX = 1100;

/** Paño de siembra desordenada (px): los papelitos caen como en un tablón real. */
export const SIEMBRA = { x0: 24, x1: 3200, y0: 24, y1: ALTO_MAX - 400, intentos: 12 } as const;

/** Límite del backend (CHECK -100000–100000, mundo infinito). */
export const POS_MIN = -100000;
export const POS_MAX = 100000;

/** Acota una coordenada al mundo -100000–100000. */
export function acotar(v: number): number {
	return Math.min(POS_MAX, Math.max(POS_MIN, Math.round(v)));
}

/** Acota una coordenada Y al mundo infinito (igual que acotar, alias histórico). */
export function acotarY(v: number): number {
	return acotar(v);
}

/** Redondea a entero y acota al paño (snap de 1px, sin grilla visible). */
export function encajarGrid(v: number): number {
	return acotar(Math.round(v));
}

/** Hash FNV-1a de 32 bits: seed estable por índice/id (como seedDeId en papel.ts). */
export function seedSiembra(clave: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < clave.length; i++) {
		h ^= clave.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/** PRNG mulberry32: secuencia reproducible desde el seed. */
function mulberry(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/** ¿El candidato tapa del todo a alguna caja ya sembrada? (reusa franja anti-tapa). */
export function tapaEntera(cand: Caja, sembradas: Caja[]): boolean {
	for (const r of sembradas) {
		if (!seSolapan(cand, r)) continue;
		const quedaW = r.w - (Math.min(cand.x + cand.w, r.x + r.w) - Math.max(cand.x, r.x));
		const quedaH = r.h - (Math.min(cand.y + cand.h, r.y + r.h) - Math.max(cand.y, r.y));
		if (quedaW < franjaMinima(r.w) && quedaH < franjaMinima(r.h)) return true;
	}
	return false;
}

/** Margen mínimo de franja que deja el candidato (0 = tapa total, ≥1 = libre o con franja). */
function puntajeSiembra(cand: Caja, sembradas: Caja[]): number {
	let peor = Infinity;
	for (const r of sembradas) {
		if (!seSolapan(cand, r)) continue;
		const quedaW = r.w - (Math.min(cand.x + cand.w, r.x + r.w) - Math.max(cand.x, r.x));
		const quedaH = r.h - (Math.min(cand.y + cand.h, r.y + r.h) - Math.max(cand.y, r.y));
		peor = Math.min(peor, Math.max(quedaW / franjaMinima(r.w), quedaH / franjaMinima(r.h)));
	}
	return peor === Infinity ? 2 : peor;
}

/** Candidata desordenada n-ésima para (índice/id): determinista, encajada a 1px. */
function candidataSiembra(i: number, id: string, n: number): { x: number; y: number } {
	const rnd = mulberry(seedSiembra(`${id}#${i}:${n}`));
	return {
		x: encajarGrid(SIEMBRA.x0 + rnd() * (SIEMBRA.x1 - SIEMBRA.x0)),
		y: encajarGrid(SIEMBRA.y0 + rnd() * (SIEMBRA.y1 - SIEMBRA.y0))
	};
}

/** Orden del explorador de pila (segmentado, rioplatense). Puro y testeable. */
export type OrdenPila = 'recientes' | 'antiguas' | 'categoria' | 'az';
export interface FichaPila {
	id: string;
	titulo: string;
	autor: string;
	creada: string;
	categoria: string;
}
/** Ordena fichas para el explorador: recientes/antiguas por fecha, categoría o A-Z. */
export function ordenarExplorador(fichas: FichaPila[], orden: OrdenPila): FichaPila[] {
	const arr = [...fichas];
	if (orden === 'recientes')
		arr.sort((a, b) => (b.creada < a.creada ? -1 : b.creada > a.creada ? 1 : a.id < b.id ? -1 : 1));
	else if (orden === 'antiguas')
		arr.sort((a, b) => (a.creada < b.creada ? -1 : a.creada > b.creada ? 1 : a.id < b.id ? -1 : 1));
	else if (orden === 'categoria')
		arr.sort((a, b) =>
			a.categoria < b.categoria
				? -1
				: a.categoria > b.categoria
					? 1
					: a.titulo.localeCompare(b.titulo, 'es')
		);
	else arr.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
	return arr;
}

/** Posición desordenada tipo tablón para las postas sin pos_x/pos_y.
 *  Determinista por índice/id (estable entre recargas); prueba hasta 12
 *  candidatas y se queda con la primera que no tape entera a las ya
 *  sembradas, o con la menos peor si todas tapan. Puro y testeable. */
export function posicionInicial(
	i: number,
	id = '',
	sembradas: Caja[] = [],
	w: number = TABLERO.w
): { x: number; y: number } {
	let peor = candidataSiembra(i, id, 0);
	let peorPuntaje = puntajeSiembra({ ...peor, w, h: 300 }, sembradas);
	for (let n = 0; n < SIEMBRA.intentos; n++) {
		const c = candidataSiembra(i, id, n);
		const caja = { ...c, w, h: 300 };
		if (!tapaEntera(caja, sembradas)) return c;
		const p = puntajeSiembra(caja, sembradas);
		if (p > peorPuntaje) {
			peor = c;
			peorPuntaje = p;
		}
	}
	return peor;
}

/** Ancho del paño según cantidad (para el scroll horizontal). */
export function anchoPano(n: number): number {
	return 48 + Math.ceil(n / TABLERO.filas) * TABLERO.gapX;
}

export interface Caja {
	x: number;
	y: number;
	w: number;
	h: number;
}

/** Franja visible mínima al solapar: 25% del papel o 120px (lo menor). */
export function franjaMinima(w: number): number {
	return Math.min(w * 0.25, 120);
}

/** ¿Dos cajas AABB se solapan? Puro y testeable. */
export function seSolapan(a: Caja, b: Caja): boolean {
	return a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
}

/** Zoom de cámara del tablero: escala 0.5–1.5 en pasos de 0.1. Puro y testeable. */
export const ZOOM = { min: 0.5, max: 1.5, paso: 0.1 } as const;

/** Acota el zoom al rango permitido, redondeado al paso. */
export function acotarZoom(v: number): number {
	const c = Math.min(ZOOM.max, Math.max(ZOOM.min, v));
	return Math.round(c / ZOOM.paso) * ZOOM.paso;
}

/**
 * Ordena una pila por antigüedad: la más VIEJA primero (= arriba).
 * Puro y testeable. `creadas` mapea id → ISO de created_at.
 */
export function ordenarPila(ids: string[], creadas: Map<string, string>): string[] {
	return [...ids].sort((a, b) => {
		const ca = creadas.get(a) ?? '';
		const cb = creadas.get(b) ?? '';
		if (ca !== cb) return ca < cb ? -1 : 1;
		return a < b ? -1 : 1;
	});
}

/** Clave estable de pila: su miembro más viejo (índice 0 tras ordenarPila). */
export function clavePila(pila: string[]): string {
	return pila[0] ?? '';
}

/** Orden visible de una pila aplicando la rotación del ciclo (k vueltas). */
export function rotarPila(pila: string[], rot: number): string[] {
	if (rot === 0 || pila.length === 0) return pila;
	const k = ((rot % pila.length) + pila.length) % pila.length;
	return [...pila.slice(k), ...pila.slice(0, k)];
}

/** Parsea un param de query a número finito, o null si ausente/vacío/no numérico. */
export function parsearCoord(raw: string | null): number | null {
	if (raw == null || raw.trim() === '') return null;
	const v = Number(raw);
	return Number.isFinite(v) ? v : null;
}

/**
 * Grupos de solape (pilas) por conexión transitiva sobre cajas AABB.
 * Devuelve solo grupos de 2+. Puro y testeable.
 */
export function gruposSolape(ids: string[], cajas: Map<string, Caja>): string[][] {
	const grupos: string[][] = [];
	const visto = new Set<string>();
	for (const id of ids) {
		if (visto.has(id)) continue;
		const grupo = [id];
		visto.add(id);
		let cambio = true;
		while (cambio) {
			cambio = false;
			for (const otro of ids) {
				if (visto.has(otro)) continue;
				const co = cajas.get(otro);
				if (!co) continue;
				const toca = grupo.some((g) => {
					const cg = cajas.get(g);
					return cg ? seSolapan(cg, co) : false;
				});
				if (toca) {
					grupo.push(otro);
					visto.add(otro);
					cambio = true;
				}
			}
		}
		if (grupo.length >= 2) grupos.push(grupo);
	}
	return grupos;
}

/**
 * Posiciones en abanico alrededor de (cx, cy) para desparramar una pila.
 * Puro y testeable: radio 260px, paso angular dorado.
 */
export function abanico(cx: number, cy: number, n: number): { x: number; y: number }[] {
	const pts: { x: number; y: number }[] = [];
	for (let i = 0; i < n; i++) {
		const a = i * 2.39996;
		const r = 260 * Math.sqrt((i + 1) / n);
		pts.push({ x: encajarGrid(cx + Math.cos(a) * r), y: encajarGrid(cy + Math.sin(a) * r) });
	}
	return pts;
}
/** Paso de la cascada semántica (px por nivel, en coordenadas de paño). */
export const PASO_CASCADA = 18;

/** Radio de cercanía para colapsar a burbuja (px de paño). */
export const RADIO_AGRUPAR = 200;

/** Nivel de representación según el zoom de cámara. Puro y testeable. */
export type NivelZoom = 'burbuja' | 'cascada' | 'individual';
export function nivelZoom(z: number): NivelZoom {
	if (z < 0.6) return 'burbuja';
	if (z <= 0.9) return 'cascada';
	return 'individual';
}

/** Offset visual de cascada por nivel (0 = base, sin tocar pos_x/pos_y). */
export function offsetCascada(nivel: number): { dx: number; dy: number } {
	return { dx: nivel * PASO_CASCADA, dy: nivel * PASO_CASCADA };
}

export interface Punto {
	id: string;
	x: number;
	y: number;
}

/** Centroide (promedio) de un grupo de puntos. Puro y testeable. */
export function centroide(pts: Punto[]): { x: number; y: number } {
	if (pts.length === 0) return { x: 0, y: 0 };
	const sx = pts.reduce((s, p) => s + p.x, 0);
	const sy = pts.reduce((s, p) => s + p.y, 0);
	return { x: Math.round(sx / pts.length), y: Math.round(sy / pts.length) };
}

/**
 * Agrupa papeles cercanos por distancia euclídea (transitiva).
 * Devuelve solo grupos de 2+, ordenados por id para ser determinista.
 * Puro y testeable. `radio` en px de paño.
 */
export function agruparCercanas(papeles: Punto[], radio = RADIO_AGRUPAR): string[][] {
	const grupos: string[][] = [];
	const visto = new Set<string>();
	const cerca = (a: Punto, b: Punto) => Math.hypot(a.x - b.x, a.y - b.y) <= radio;
	for (const p of papeles) {
		if (visto.has(p.id)) continue;
		const grupo = [p.id];
		visto.add(p.id);
		let cambio = true;
		while (cambio) {
			cambio = false;
			for (const otro of papeles) {
				if (visto.has(otro.id)) continue;
				const toca = grupo.some((g) => {
					const pg = papeles.find((q) => q.id === g);
					return pg ? cerca(pg, otro) : false;
				});
				if (toca) {
					grupo.push(otro.id);
					visto.add(otro.id);
					cambio = true;
				}
			}
		}
		if (grupo.length >= 2) grupos.push([...grupo].sort());
	}
	return grupos;
}

export const CAMARA_KEY = 'posta-tablero-camara';

/** Categoría mayoritaria de un grupo (empate: primera alfabética). Null si vacío. */
export function categoriaMayoritaria(cats: string[]): string | null {
	if (cats.length === 0) return null;
	const conteo = new Map<string, number>();
	for (const c of cats) conteo.set(c, (conteo.get(c) ?? 0) + 1);
	let mejor: string | null = null;
	let mejorN = -1;
	for (const [c, n] of conteo) {
		if (n > mejorN || (n === mejorN && (mejor == null || c < mejor))) {
			mejor = c;
			mejorN = n;
		}
	}
	return mejor;
}

/** Margen de virtualización: un papel de reserva alrededor del viewport. */
export const MARGEN_VIRTUAL = 420;

/**
 * ¿La caja se ve en el viewport del paño (coordenadas de paño, sin zoom)?
 * Incluye un margen de un papel para no recortar al borde. Puro y testeable.
 */
export function cajaEnVista(
	c: Caja,
	vista: { l: number; t: number; w: number; h: number },
	margen = MARGEN_VIRTUAL
): boolean {
	return (
		c.x + c.w + margen > vista.l &&
		c.x - margen < vista.l + vista.w &&
		c.y + c.h + margen > vista.t &&
		c.y - margen < vista.t + vista.h
	);
}
