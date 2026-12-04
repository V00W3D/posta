/** Id estable de familia guardado en el tramo (nada arbitrario). */
export type FontId = 'base' | 'serif' | 'mono' | 'round' | 'hand' | 'heavy' | 'poppins' | 'montserrat' | 'nunito' | 'lora' | 'playfair' | 'oswald' | 'bebas' | 'dancing' | 'lobster' | 'shadows' | 'marker';

/** Sonda de detección por familia (para leer el DOM del editor). */
const PROBES: Record<Exclude<FontId, 'base'>, string> = {
	serif: 'roboto slab',
	mono: 'space mono',
	round: 'quicksand',
	hand: 'caveat',
	heavy: 'archivo black',
	poppins: 'poppins',
	montserrat: 'montserrat',
	nunito: 'nunito',
	lora: 'lora',
	playfair: 'playfair display',
	oswald: 'oswald',
	bebas: 'bebas neue',
	dancing: 'dancing script',
	lobster: 'lobster',
	shadows: 'shadows into light',
	marker: 'permanent marker'
};

/** Lista cerrada de familias del composer (etiqueta visible). */
export const FONT_LIST: { id: FontId; label: string }[] = [
	{ id: 'base', label: 'Normal' },
	{ id: 'serif', label: 'Serif' },
	{ id: 'mono', label: 'Mono' },
	{ id: 'round', label: 'Redonda' },
	{ id: 'hand', label: 'A mano' },
	{ id: 'heavy', label: 'Titular' },
	{ id: 'poppins', label: 'Moderna' },
	{ id: 'montserrat', label: 'Urbana' },
	{ id: 'nunito', label: 'Suave' },
	{ id: 'lora', label: 'Libro' },
	{ id: 'playfair', label: 'Elegante' },
	{ id: 'oswald', label: 'Alta' },
	{ id: 'bebas', label: 'Cartel' },
	{ id: 'dancing', label: 'Manuscrita' },
	{ id: 'lobster', label: 'Retro' },
	{ id: 'shadows', label: 'Tiza' },
	{ id: 'marker', label: 'Marcador' }
];

/** Familia CSS para aplicar al seleccionar (el render usa la clase f-*). */
export const fontProbeOf = (id: string): string => {
	const names: Record<string, string> = {
		serif: "'Roboto Slab', Georgia, serif",
		mono: "'Space Mono', ui-monospace, monospace",
		round: "'Quicksand', system-ui, sans-serif",
		hand: "'Caveat', cursive",
		heavy: "'Archivo Black', system-ui, sans-serif",
		poppins: "'Poppins', system-ui, sans-serif",
		montserrat: "'Montserrat', system-ui, sans-serif",
		nunito: "'Nunito', system-ui, sans-serif",
		lora: "'Lora', Georgia, serif",
		playfair: "'Playfair Display', Georgia, serif",
		oswald: "'Oswald', system-ui, sans-serif",
		bebas: "'Bebas Neue', system-ui, sans-serif",
		dancing: "'Dancing Script', cursive",
		lobster: "'Lobster', cursive",
		shadows: "'Shadows Into Light', cursive",
		marker: "'Permanent Marker', cursive"
	};
	return names[id] ?? '';
};

/** Clase global f-* del id (o '' si es base o desconocido). */
export const fontClassOf = (id: string | undefined): string => {
	if (!id || id === 'base') return '';
	return (PROBES as Record<string, string>)[id] ? `f-${id}` : '';
};

/** Id desde la clase f-* (el editor repinta con clase, sin estilo). */
export const fontIdOfClass = (cls: string | undefined): string => {
	if (!cls || typeof cls !== 'string') return '';
	const m = cls.match(/\bf-([a-z]+)\b/);
	if (!m || !(m[1]! in PROBES)) return '';
	return m[1]!;
};

/** Id de fuente desde una familia CSS (para leer el DOM del editor). */
export const fontIdOf = (family: string | undefined): string => {
	if (!family) return '';
	const low = family.toLowerCase();
	for (const [id, probe] of Object.entries(PROBES)) if (low.includes(probe)) return id;
	return '';
};
