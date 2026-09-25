/**
 * @module papel
 * @description Geometría determinista de los papelitos: hash del id como
 *              seed y clip-path poligonal por borde (spikes/waves/torn).
 *              Puro y testeable; el mismo id siempre da el mismo recorte.
 */

/** Hash FNV-1a de 32 bits: seed estable por id de posta. */
export function seedDeId(id: string): number {
	let h = 0x811c9dc5;
	for (let i = 0; i < id.length; i++) {
		h ^= id.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/** PRNG mulberry32: secuencia reproducible desde el seed. */
export function aleatorio(seed: number): () => number {
	let a = seed >>> 0;
	return () => {
		a |= 0;
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Genera el `clip-path: polygon(...)` del borde, en % sobre la caja.
 * `recto` devuelve null (sin recorte, manda el radio 0). La amplitud y la
 * frecuencia crecen con la intensidad (1–3); `torn` mete jitter con el
 * PRNG semillado por id, así cada posta es única pero estable.
 */
export function clipPapel(
	borde: string,
	intensidad: number,
	id: string
): string | null {
	if (borde === 'recto') return null;
	const n = 6 + intensidad * 4;
	const amp = intensidad * 1.1;
	const rnd = aleatorio(seedDeId(id));
	const pts: string[] = [];
	const f = (v: number): string => v.toFixed(2);
	// Borde superior (izq → der): y oscila hacia adentro.
	for (let i = 0; i <= n; i++) {
		const x = (i / n) * 100;
		pts.push(`${f(x)}% ${f(profundidad(borde, i, n, amp, rnd))}%`);
	}
	// Borde derecho (arriba → abajo).
	for (let i = 1; i <= n; i++) {
		const y = (i / n) * 100;
		pts.push(`${f(100 - profundidad(borde, i, n, amp, rnd))}% ${f(y)}%`);
	}
	// Borde inferior (der → izq).
	for (let i = 1; i <= n; i++) {
		const x = 100 - (i / n) * 100;
		pts.push(`${f(x)}% ${f(100 - profundidad(borde, i, n, amp, rnd))}%`);
	}
	// Borde izquierdo (abajo → arriba).
	for (let i = 1; i <= n - 1; i++) {
		const y = 100 - (i / n) * 100;
		pts.push(`${f(profundidad(borde, i, n, amp, rnd))}% ${f(y)}%`);
	}
	return `polygon(${pts.join(', ')})`;
}

/** Profundidad del recorte en % según el borde (0 = filo de la caja). */
function profundidad(
	borde: string,
	i: number,
	n: number,
	amp: number,
	rnd: () => number
): number {
	if (borde === 'spikes') return i % 2 === 0 ? 0 : amp;
	if (borde === 'waves') return amp / 2 + (amp / 2) * Math.sin((i / n) * Math.PI * 4);
	return rnd() * amp; // torn: jitter único por posta
}
