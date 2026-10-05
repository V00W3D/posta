/**
 * @module papel
 * @description Geometría y tinta deterministas de los papelitos: clip-path
 *              poligonal por borde (spikes/waves/torn) y fondo pastel con
 *              variación de tono por id. Puro y testeable.
 */

/** Hash FNV-1a de 32 bits: seed estable por id de posta. */
export const seedDeId = (id: string): number => {
	let h = 0x811c9dc5;
	for (let i = 0; i < id.length; i++) {
		h ^= id.charCodeAt(i);
		h = Math.imul(h, 0x01000193);
	}
	return h >>> 0;
}

/** PRNG mulberry32: secuencia reproducible desde el seed. */
export const aleatorio = (seed: number): () => number => {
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
/** Símbolo exportado `clipPapel`. */
export const clipPapel = (borde: string, intensidad: number, id: string): string | null => {
	if (borde === 'recto') return null;
	const n = 6 + intensidad * 4;
	const amp = intensidad * 2.2;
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
const profundidad = (borde: string, i: number, n: number, amp: number, rnd: () => number): number => {
	if (borde === 'spikes') return i % 2 === 0 ? 0 : amp;
	if (borde === 'waves') return amp / 2 + (amp / 2) * Math.sin((i / n) * Math.PI * 5);
	// torn: muescas irregulares reales — base + desgarro profundo ocasional.
	const base = rnd() * amp;
	return rnd() < 0.25 ? base + amp * 0.8 : base;
}

/** Pasteles cerrados de tinta (claves válidas del estilo, más 'auto'). */
export const TINTA_BASE: Record<string, string> = {
	marfil: '#faf6ec',
	arena: '#f0e2c8',
	celeste: '#e3eef7',
	menta: '#e2f1e6',
	rosa: '#f7e6e4',
	lila: '#e9e6f5'
};

/**
 * Contraste WCAG sobre el pastel: el fondo pastel va inline y el tema de
 * la app es claro único, así que la tinta se elige solo por luminancia
 * del fondo para sostener AA (≥4.5) sobre el pastel.
 */

/** Tintas candidatas: oscura = --color-ink-900 (texto sobre pastel claro);
 *  clara = --color-paper-raised (reserva si un fondo futuro oscurece). */
export const PAPEL_INK_OSCURO = '#1e1c18';
export const PAPEL_INK_CLARO = '#fdfcf9';

/** Luminancia relativa WCAG 2.x de un hex `#rrggbb` (0–1). */
export const luminancia = (hex: string): number => {
	const c = [1, 3, 5].map((i) => {
		const v = parseInt(hex.slice(i, i + 2), 16) / 255;
		return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
	});
	return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
}

/** Ratio de contraste WCAG entre dos hex (1–21). */
export const contraste = (a: string, b: string): number => {
	const [hi, lo] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

/**
 * Tinta de texto AA (≥4.5) sobre un fondo pastel dado. Los 6 pasteles son
 * claros (L≈0.8–0.9) así que siempre gana la tinta oscura. Si un pastel
 * futuro oscurece, la rama clara lo cubre sin cambiar el contrato.
 */
/** Símbolo exportado `tintaTextoFondo`. */
export const tintaTextoFondo = (fondo: string): string => {
	return contraste(fondo, PAPEL_INK_OSCURO) >= 4.5 ? PAPEL_INK_OSCURO : PAPEL_INK_CLARO;
}
/** Rotación del papelito en grados (±2°), determinista por id.
 *  El jitter sale del seed FNV del id; respeta reduced-motion en CSS
 *  (PostPaper anula la transform con la media query). */
export const rotacionPapel = (id: string): number => {
	const r = aleatorio(seedDeId(`giro:${id}`))();
	return Math.round((r * 4 - 2) * 10) / 10;
}
/** Tinta por defecto según textura (auto). */
export const tintaAuto = (textura: string): string => {
	if (textura === 'kraft') return 'arena';
	if (textura === 'cuadriculado') return 'celeste';
	return 'marfil';
}

/** Papel por categoría: color de papel + sujetador (pin o cinta).
 *  Fuente única: los slugs canónicos son los 7 del catálogo del backend
 *  (GET /categorias, seed `categorias`); `papel.cssVariables()` genera las
 *  variables `--color-papel-*` / `--color-cinta-*` de app.css, así que no
 *  hay dos copias de hex. Los alias viejos (`ventas`, `perdidos`, …)
 *  existen solo por compatibilidad con datos ya guardados. */
/** Un par papel/cinta del catálogo (DIS-01). */
export type ParPapel = {
	papel: string;
	cinta: string;
	icono: string;
}
/** Los 7 pares del catálogo (DIS-01), en orden de `sort_order` del seed.
 *  Fuente única: app.css los espeja y `accent_hex` del seed coincide
 *  con la cinta. La categoría legacy solo vive en el wire; la UI visible
 *  usa propiedades (PROPERTY_PAPERS) desde D-34. */
export const PAPELES_CATALOGO: Record<string, ParPapel> = {
	venta_oferta: { papel: '#f3e3a9', cinta: '#a8681f', icono: 'tag' },
	objetos_perdidos: { papel: '#d5e6ee', cinta: '#3f7390', icono: 'search' },
	alerta_reporte: { papel: '#f1d3c8', cinta: '#9a3a26', icono: 'triangle-alert' },
	ayuda_mutua: { papel: '#ddebdd', cinta: '#4e6b43', icono: 'hand-heart' },
	propuesta: { papel: '#e6dff0', cinta: '#5f4a7d', icono: 'lightbulb' },
	servicio: { papel: '#d8e8e4', cinta: '#2f6e68', icono: 'wrench' },
	lugares: { papel: '#eedfc3', cinta: '#7a5f12', icono: 'map-pin' }
};
/** Alias de slugs viejos → slug canónico (datos ya guardados). */
const ALIAS_CATEGORIA: Record<string, string> = {
	ventas: 'venta_oferta',
	venta: 'venta_oferta',
	perdidos: 'objetos_perdidos',
	perdido: 'objetos_perdidos',
	perdida: 'objetos_perdidos',
	perdidas: 'objetos_perdidos',
	alerta: 'alerta_reporte',
	alertas: 'alerta_reporte',
	servicios: 'ayuda_mutua',
	ayuda: 'ayuda_mutua',
	eventos: 'propuesta',
	evento: 'propuesta',
	busquedas: 'lugares',
	busqueda: 'lugares',
	avisos: 'lugares',
	aviso: 'lugares'
};
/** Resuelve el papel de una categoría (tinta + color de cinta/pin). Clave
 *  desconocida → marfil con cinta de venta (visible pero sobria).
 *  Uso interno/compatibilidad: la UI visible usa `paperOfProperty`. */
export const papelDeCategoria = (category: string): { tinta: string; cinta: string } => {
	const canonico = PAPELES_CATALOGO[category] ? category : (ALIAS_CATEGORIA[category] ?? null);
	if (canonico && PAPELES_CATALOGO[canonico]) {
		const v = PAPELES_CATALOGO[canonico]!;
		return { tinta: v.papel, cinta: v.cinta };
	}
	return { tinta: TINTA_BASE['marfil']!, cinta: '#a8681f' };
}

/** Mapeo legacy slug → propiedad (espejo de PROPERTY_BY_SLUG del dominio,
 *  para vistas viejas sin `propiedades`). */
const LEGACY_SLUG_TO_PROPERTY: Record<string, string> = {
	'venta_oferta': 'mercado',
	'servicio': 'mercado',
	'objetos_perdidos': 'ayuda',
	'ayuda_mutua': 'ayuda',
	'alerta_reporte': 'aviso',
	'propuesta': 'aviso',
	'lugares': 'aviso'
};

/** Papel por propiedad visible (D-34): la cinta hereda el color de la
 *  categoría legacy equivalente (mercado→venta, ayuda→ayuda_mutua,
 *  aviso→alerta_reporte, diálogo→propuesta). */
export const PROPERTY_PAPERS: Record<string, { tinta: string; cinta: string }> = {
	'mercado': { tinta: '#f3e3a9', cinta: '#a8681f' },
	'ayuda': { tinta: '#ddebdd', cinta: '#4e6b43' },
	'aviso': { tinta: '#f1d3c8', cinta: '#9a3a26' },
	'dialogo': { tinta: '#e6dff0', cinta: '#5f4a7d' }
};

/**
 * Propiedad visible de un post: la primera de `propiedades`, o la
 * derivada del slug legacy cuando viene vacío (vistas viejas).
 */
export const propertyOfPost = (post: { propiedades?: string[] | null; categoria: string }): string => {
	const first = (post.propiedades ?? []).find((p) => p in PROPERTY_PAPERS);
	if (first) return first;
	return LEGACY_SLUG_TO_PROPERTY[post.categoria] ?? 'aviso';
}

/** Rótulo visible en mayúsculas de una propiedad (DIÁLOGO lleva tilde). */
export const propertyLabel = (propiedad: string): string => {
	if (propiedad === 'dialogo') return 'DIÁLOGO';
	return propiedad.toUpperCase();
}

/** Resuelve el papel de una propiedad visible (tinta + cinta). */
export const paperOfProperty = (propiedad: string): { tinta: string; cinta: string } => {
	return PROPERTY_PAPERS[propiedad] ?? PROPERTY_PAPERS['aviso']!;
}

/** ¿Este papelito va con cinta en vez de pin? Determinista por id (~1 de cada 3). */
export const conCinta = (id: string): boolean => {
	return aleatorio(seedDeId(`cinta:${id}`))() < 0.34;
}

/** Adorno extra del papelito (además de pin/cinta), determinista por id.
 *  `clip` = clip metálico arriba, `doble` = cinta en esquinas,
 *  `cafe` = mancha de café sutil, `nada` = sin adorno. Puro y testeable. */
export type AdornoPapel = 'clip' | 'doble' | 'cafe' | 'nada';
export const adornoPapel = (id: string): AdornoPapel => {
	const r = aleatorio(seedDeId(`adorno:${id}`))();
	if (r < 0.22) return 'clip';
	if (r < 0.44) return 'doble';
	if (r < 0.62) return 'cafe';
	return 'nada';
}

/**
 * Fondo pastel de la posta: resuelve la tinta (auto → default por textura)
 * y rota el tono ±8% de forma determinista por id. Siempre devuelve hex.
 */
export const tintaFondo = (id: string, textura: string, tinta: string): string => {
	const key = tinta === 'auto' ? tintaAuto(textura) : tinta;
	const base = TINTA_BASE[key] ?? TINTA_BASE['marfil']!;
	const rnd = aleatorio(seedDeId(`tinta:${id}`));
	const delta = (rnd() * 2 - 1) * 8; // ±8% de tono
	return rotarTono(base, delta);
}

/** Rota el tono de un hex en grados (hsl, preserva s/l). */
const rotarTono = (hex: string, grados: number): string => {
	const r = parseInt(hex.slice(1, 3), 16) / 255;
	const g = parseInt(hex.slice(3, 5), 16) / 255;
	const b = parseInt(hex.slice(5, 7), 16) / 255;
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	let h = 0;
	const l = (max + min) / 2;
	const d = max - min;
	let s = 0;
	if (d !== 0) {
		s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
		if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
		else if (max === g) h = ((b - r) / d + 2) * 60;
		else h = ((r - g) / d + 4) * 60;
	}
	h = (h + grados + 360) % 360;
	const c = (1 - Math.abs(2 * l - 1)) * s;
	const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
	const m = l - c / 2;
	let rr = 0;
	let gg = 0;
	let bb = 0;
	if (h < 60) [rr, gg, bb] = [c, x, 0];
	else if (h < 120) [rr, gg, bb] = [x, c, 0];
	else if (h < 180) [rr, gg, bb] = [0, c, x];
	else if (h < 240) [rr, gg, bb] = [0, x, c];
	else if (h < 300) [rr, gg, bb] = [x, 0, c];
	else [rr, gg, bb] = [c, 0, x];
	const to = (v: number): string =>
		Math.round((v + m) * 255)
			.toString(16)
			.padStart(2, '0');
	return `#${to(rr)}${to(gg)}${to(bb)}`;
}
