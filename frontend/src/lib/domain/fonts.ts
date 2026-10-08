/** Id estable de familia guardado en el tramo (nada arbitrario). */
export type FontId = 'base' | 'serif' | 'mono' | 'round' | 'hand' | 'heavy';

/** Sonda de detección por familia (para leer el DOM del editor). */
const PROBES: Record<Exclude<FontId, 'base'>, string> = {
	serif: 'roboto slab',
	mono: 'space mono',
	round: 'quicksand',
	hand: 'caveat',
	heavy: 'archivo black'
};

/** Lista cerrada de familias del composer (etiqueta visible). */
export const FONT_LIST: { id: FontId; label: string }[] = [
	{ id: 'base', label: 'Normal' },
	{ id: 'serif', label: 'Serif' },
	{ id: 'mono', label: 'Mono' },
	{ id: 'round', label: 'Redonda' },
	{ id: 'hand', label: 'A mano' },
	{ id: 'heavy', label: 'Titular' }
];

/** Familia CSS para aplicar al seleccionar (el render usa la clase f-*). */
export const fontProbeOf = (id: string): string => {
	const names: Record<string, string> = {
		serif: "'Roboto Slab', Georgia, serif",
		mono: "'Space Mono', ui-monospace, monospace",
		round: "'Quicksand', system-ui, sans-serif",
		hand: "'Caveat', cursive",
		heavy: "'Archivo Black', system-ui, sans-serif"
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
