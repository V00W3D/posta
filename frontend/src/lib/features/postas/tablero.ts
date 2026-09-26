// TYPE: Functional
// ROLE: Posiciones del tablero libre — siembra desordenada y límites.
// RESPONSIBILITY: Solo calcular x/y iniciales y acotar al paño.
// MAIN OPERATION: posicionInicial.
// NOTA: z es orden local por último tocado (frente en TableroPapelitos),
// sin persistir; acá no hay zDePila a propósito.

/** Tope blando de pila: más de esto colapsa a "fajo gordo". */
export const TOPE_PILA = 12;

/** Ancho fijo del papelito (px); el alto real lo mide el nodo (fallback 300). */
export const PAPEL_W = 320;
export const PAPEL_H_FALLBACK = 300;

/** Celda de la grilla de posiciones (px). Posiciones continuas: el snap
 *  es de 1px (redondeo a entero). */
export const GRID = 1;

/** Ancho/alto del papelito y paso de la tira horizontal (px). */
export const TABLERO = { w: 320, gapX: 420, gapY: 420, filas: 1 } as const;

/** Alto útil del paño visible (px): el backend acepta y hasta 5000 pero
 *  el tablón muestra esta franja; siembra, minimapa y cámara lo usan. */
export const ALTO_MAX = 1100;

/** Paño de siembra desordenada (px): los papelitos caen como en un tablón real. */
export const SIEMBRA = { x0: 24, x1: 3200, y0: 24, y1: ALTO_MAX - 400, intentos: 12 } as const;

/** Límite del backend (CHECK 0–5000). */
export const POS_MAX = 5000;

/** Acota una coordenada al paño 0–5000. */
export function acotar(v: number): number {
	return Math.min(POS_MAX, Math.max(0, Math.round(v)));
}

/** Acota una coordenada Y al alto útil del paño (0–ALTO_MAX). */
export function acotarY(v: number): number {
	return Math.min(ALTO_MAX, Math.max(0, Math.round(v)));
}

/** Redondea una coordenada a 1px (entero), acotada al paño. */
export function encajarGrid(v: number): number {
	return acotar(Math.round(v));
}

/** Celdas que ocupa un papel de 320×~300 con su esquina en (x, y).
 *  Devuelve las esquinas de celda que pisa (esquina encajada + ancho/alto
 *  en celdas). Puro y testeable. */
export function celdaDe(x: number, y: number, w = TABLERO.w, h = 300): { col: number; fila: number; cols: number; filas: number } {
	const cx = encajarGrid(x);
	const cy = encajarGrid(y);
	return {
		col: cx / GRID,
		fila: cy / GRID,
		cols: Math.max(1, Math.ceil(w / GRID)),
		filas: Math.max(1, Math.ceil(h / GRID))
	};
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

/** Candidata desordenada n-ésima para (índice/id): determinista, encajada a GRID. */
function candidataSiembra(i: number, id: string, n: number): { x: number; y: number } {
	const rnd = mulberry(seedSiembra(`${id}#${i}:${n}`));
	return {
		x: encajarGrid(SIEMBRA.x0 + rnd() * (SIEMBRA.x1 - SIEMBRA.x0)),
		y: encajarGrid(SIEMBRA.y0 + rnd() * (SIEMBRA.y1 - SIEMBRA.y0))
	};
}

/** Posición desordenada tipo tablón para las postas sin pos_x/pos_y.
 *  Determinista por índice/id (estable entre recargas); prueba hasta 12
 *  candidatas y se queda con la primera que no tape entera a las ya
 *  sembradas, o con la menos peor si todas tapan. Puro y testeable. */
export function posicionInicial(i: number, id = '', sembradas: Caja[] = []): { x: number; y: number } {
	let peor = candidataSiembra(i, id, 0);
	let peorPuntaje = puntajeSiembra({ ...peor, w: TABLERO.w, h: 300 }, sembradas);
	for (let n = 0; n < SIEMBRA.intentos; n++) {
		const c = candidataSiembra(i, id, n);
		const caja = { ...c, w: TABLERO.w, h: 300 };
		if (!tapaEntera(caja, sembradas)) return c;
		const p = puntajeSiembra(caja, sembradas);
		if (p > peorPuntaje) {
			peor = c;
			peorPuntaje = p;
		}
	}
	return peor;
}

/** Grilla prolija para el botón "Ordenar": columnas fijas de papelitos
 *  alineados (índice en la lista ya ordenada). */
export function posicionGrilla(i: number, columnas = 4): { x: number; y: number } {
	const col = i % columnas;
	const fila = Math.floor(i / columnas);
	return { x: encajarGrid(24 + col * TABLERO.gapX), y: encajarGrid(24 + fila * TABLERO.gapY) };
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
 * Acota un papel para nunca tapar del todo a un hermano: cada hermano
 * conserva una franja visible mínima (ver franjaMinima). Puro y testeable.
 * La regla se evalúa sobre celdas: candidato y hermanos se encajan a la
 * grilla antes de comparar y el resultado sale encajado.
 */
export function acotarAntiTapa(nx: number, ny: number, w: number, h: number, hermanos: Caja[]): { x: number; y: number } {
	let cx = encajarGrid(nx);
	let cy = encajarGrid(ny);
	const fijos = hermanos.map((r) => ({ ...r, x: encajarGrid(r.x), y: encajarGrid(r.y) }));
	for (const r of fijos) {
		const yo = { x: cx, y: cy, w, h };
		if (!seSolapan(yo, r)) continue;
		const visX = Math.min(yo.x + w, r.x + r.w) - Math.max(yo.x, r.x);
				const ocultaX = r.w - (Math.min(yo.x + w, r.x + r.w) - Math.max(yo.x, r.x));
		// Ancho/alto visible que le queda al hermano bajo el papel.
		const quedaW = r.w - (Math.min(cx + w, r.x + r.w) - Math.max(cx, r.x));
		const quedaH = r.h - (Math.min(cy + h, r.y + r.h) - Math.max(cy, r.y));
		const fx = franjaMinima(r.w);
		const fy = franjaMinima(r.h);
		void visX;
		void ocultaX;
		if (quedaW >= fx || quedaH >= fy) continue;
		// Lo tapa del todo: se corre por el eje de menor desplazamiento.
		// Las opciones se encajan a la celda y se elige la más cercana que
		// deje la franja (el encaje puede achicar el margen exacto).
		const opIzq = r.x - w + fx;
		const opDer = r.x + r.w - fx;
		const opArr = r.y - h + fy;
		const opAba = r.y + r.h - fy;
		const opts = [
			{ v: encajarGrid(opIzq), c: Math.abs(cx - encajarGrid(opIzq)) },
			{ v: encajarGrid(opDer), c: Math.abs(cx - encajarGrid(opDer)) },
			{ v: encajarGrid(opArr), c: Math.abs(cy - encajarGrid(opArr)), ejeY: true },
			{ v: encajarGrid(opAba), c: Math.abs(cy - encajarGrid(opAba)), ejeY: true }
		].sort((a, b) => a.c - b.c);
		const deja = (o: { v: number; ejeY?: boolean }): boolean => {
			const px = o.ejeY ? cx : o.v;
			const py = o.ejeY ? o.v : cy;
			if (!seSolapan({ x: px, y: py, w, h }, r)) return true;
			const qw = r.w - (Math.min(px + w, r.x + r.w) - Math.max(px, r.x));
			const qh = r.h - (Math.min(py + h, r.y + r.h) - Math.max(py, r.y));
			return qw >= fx || qh >= fy;
		};
		const mejor = opts.find(deja) ?? opts[0];
		if ((mejor as { ejeY?: boolean }).ejeY) cy = (mejor as { v: number }).v;
		else cx = (mejor as { v: number }).v;
	}
	return { x: cx, y: cy };
}

/**
 * Desliza un papel sin solapar hermanos: colisión AABB, corrige por el
 * eje de menor penetración. Puro y testeable.
 */
export function deslizarSinSolape(nx: number, ny: number, w: number, h: number, hermanos: Caja[]): { x: number; y: number } {
	let cx = nx;
	let cy = ny;
	for (const r of hermanos) {
		const ox = Math.min(cx + w, r.x + r.w) - Math.max(cx, r.x);
		const oy = Math.min(cy + h, r.y + r.h) - Math.max(cy, r.y);
		if (ox > 0 && oy > 0) {
			if (ox < oy) cx = cx + w / 2 < r.x + r.w / 2 ? r.x - w : r.x + r.w;
			else cy = cy + h / 2 < r.y + r.h / 2 ? r.y - h : r.y + r.h;
		}
	}
	return { x: cx, y: cy };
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
		pts.push({ x: encajarGrid(acotar(cx + Math.cos(a) * r)), y: encajarGrid(acotar(cy + Math.sin(a) * r)) });
	}
	return pts;
}
export const CAMARA_KEY = 'posta-tablero-camara';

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
