// TYPE: Declarative/Data
// ROLE: Tamaños de pantalla estándar de la suite e2e (INFRA-19).
// RESPONSIBILITY: Declarar los 6 viewports y sus nombres.
// DEFINES: VIEWPORTS (1920x1080, 1366x768, 1024x768, 768x1024, 390x844, 360x640).

/** Un tamaño de pantalla con nombre para las pruebas de navegador. */
export type Viewport = {
	/** Nombre corto usado en los títulos de los tests. */
	name: string;
	/** Ancho en píxeles CSS. */
	width: number;
	/** Alto en píxeles CSS. */
	height: number;
};

/** Los 6 tamaños estándar de la card INFRA-19 (escritorio, tablet, celular). */
export const VIEWPORTS: Viewport[] = [
	{ name: 'desktop-xl', width: 1920, height: 1080 },
	{ name: 'desktop', width: 1366, height: 768 },
	{ name: 'laptop', width: 1024, height: 768 },
	{ name: 'tablet', width: 768, height: 1024 },
	{ name: 'mobile', width: 390, height: 844 },
	{ name: 'mobile-sm', width: 360, height: 640 }
];

/** Subconjunto rápido para el smoke (un escritorio y un celular). */
export const SMOKE_VIEWPORTS: Viewport[] = [
	VIEWPORTS[1] as Viewport,
	VIEWPORTS[4] as Viewport
];
