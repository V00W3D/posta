// TYPE: Functional
// ROLE: Trazado procedural determinista de la ciudad de fondo.
// RESPONSIBILITY: Solo decidir qué se dibuja por coordenada de manzana.
// MAIN OPERATION: ciudadPlot (caja de manzana, avenida, plaza, diagonal, árboles).

/** Grilla base de manzana en px de mundo. */
export const MANZANA = 220;
export const CALLE = 18;
export const AVENIDA_CADA = 4;
export const AVENIDA_ANCHO = 34;

/** Hash determinista por coordenada entera → [0,1). */
export function hash2(x: number, y: number): number {
	let h = (x * 374761393 + y * 668265263) | 0;
	h = Math.imul(h ^ (h >>> 13), 1274126177);
	return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

/** Ancho/alto interior de la manzana (varía con hash, determinista). */
export function manzanaCaja(mx: number, my: number): { w: number; h: number; dx: number; dy: number } {
	const h1 = hash2(mx, my);
	const h2 = hash2(my, mx * 3 + 7);
	const w = 130 + Math.floor(h1 * 50); // 130–180
	const h = 110 + Math.floor(h2 * 60); // 110–170
	return { w, h, dx: (MANZANA - w) / 2, dy: (MANZANA - h) / 2 };
}

/** True si la calle en ese índice es avenida ancha. */
export function esAvenida(i: number): boolean {
	return ((i % AVENIDA_CADA) + AVENIDA_CADA) % AVENIDA_CADA === 0;
}

/** Manzana de la plaza central (rompe la monotonía). */
export function esPlaza(mx: number, my: number): boolean {
	return mx >= -1 && mx <= 0 && my >= -1 && my <= 0;
}

/** La diagonal cruza donde (mx - my) es 0 o 1: rotonda en el origen. */
export function enDiagonal(mx: number, my: number): boolean {
	return mx - my === 2;
}
export function esRotonda(mx: number, my: number): boolean {
	return mx === 2 && my === 0;
}

/** Árboles decorativos dentro de la manzana: puntos deterministas 0–4. */
export function arboles(mx: number, my: number): { fx: number; fy: number; r: number }[] {
	const n = Math.floor(hash2(mx * 5 + 1, my * 5 + 3) * 5);
	const out = [];
	for (let i = 0; i < n; i++) {
		out.push({
			fx: hash2(mx * 11 + i, my * 7 + i * 2),
			fy: hash2(mx * 13 + i * 3, my * 17 + i),
			r: 5 + hash2(mx + i * 29, my + i * 31) * 5
		});
	}
	return out;
}

/** Paleta de plano urbano: fondo azul-grisáceo, manzanas blancas,
 *  plaza verde, río celeste, tinta birome para lotes propios. */
export const PALETA = {
	fondo: '#e8eef2',
	calle: '#e8eef2',
	avenida: '#d3dde6',
	manzana: '#ffffff',
	bordeManzana: '#b6c5d4',
	loteFondo: '#dde7f0',
	plaza: '#9dc08b',
	arbol: '#5f8f52',
	rio: '#9cc3e5',
	techo: '#5b6b7d',
	pared: '#ffffff',
	bordePlot: '#1d40c0',
	diagonal: '#f4d35e'
};

/** El río corre por la columna mx === -3 (banda celeste continua). */
export function esRio(mx: number): boolean {
	return mx === -3;
}
