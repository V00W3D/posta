// TYPE: Functional
// ROLE: Preferencias de lectura cómoda (texto + densidad) de la cuenta
// RESPONSIBILITY: Tipos, defaults y aplicación al <html> de apariencia
// MAIN OPERATION: applyAppearance aplica data-text/data-density + persiste local

/** Tamaño de texto de las tarjetas (3 pasos). */
export type CardText = 'chico' | 'normal' | 'grande';

/** Densidad de las tarjetas del feed. */
export type CardDensity = 'comoda' | 'compacta';

/** Preferencia de lectura de la cuenta. */
export type Appearance = {
	text: CardText;
	density: CardDensity;
};

/** Defaults: lectura normal y cómoda. */
export const APPEARANCE_DEFAULT: Appearance = { text: 'normal', density: 'comoda' };

/** Claves de atributo por cuenta (PUT /me/atributos/:clave, ocultos). */
export const APPEARANCE_KEYS = {
	text: 'apariencia_texto',
	density: 'apariencia_densidad'
} as const;

const isText = (v: unknown): v is CardText =>
	v === 'chico' || v === 'normal' || v === 'grande';

const isDensity = (v: unknown): v is CardDensity => v === 'comoda' || v === 'compacta';

/** Normaliza valores crudos (atributo o localStorage) a una apariencia válida. */
export const normalizeAppearance = (text: unknown, density: unknown): Appearance => ({
	text: isText(text) ? text : APPEARANCE_DEFAULT.text,
	density: isDensity(density) ? density : APPEARANCE_DEFAULT.density
});

/**
 * Aplica la preferencia al documento y al respaldo local.
 * Si falla el DOM (SSR), no rompe: solo persiste en memoria.
 */
export const applyAppearance = (a: Appearance): void => {
	try {
		document.documentElement.dataset['text'] = a.text;
		document.documentElement.dataset['density'] = a.density;
		localStorage.setItem('posta-apariencia', JSON.stringify(a));
	} catch {
		// Sin DOM o sin storage: la vista usa los defaults.
	}
};

/** Lee el respaldo local (sin sesión o antes de cargar la cuenta). */
export const readLocalAppearance = (): Appearance => {
	try {
		const raw = localStorage.getItem('posta-apariencia');
		if (!raw) return { ...APPEARANCE_DEFAULT };
		const p = JSON.parse(raw) as Partial<Appearance>;
		return normalizeAppearance(p.text, p.density);
	} catch {
		return { ...APPEARANCE_DEFAULT };
	}
};
