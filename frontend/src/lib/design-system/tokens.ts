/*
TYPE: Contract
ROLE: Espejo runtime de los tokens de app.css para canvas y JS
RESPONSIBILITY: Exponer los hex del @theme como constantes para código que no lee CSS (canvas, SVG inline)
DEFINED: THEME (paleta base) y DETALLE (ilustración decorativa de papelitos)
*/
// Espejo de app.css `@theme` (tema claro único, DIS-01). El canvas no lee
// custom properties en tests (node) ni conviene leerlas por frame, así que
// los valores viven acá como constantes; si cambia app.css hay que cambiar
// acá (el test anti-hex solo permite hex en este archivo y en papel.ts).
/** Espejo de los tokens de `app.css` para canvas y JS que no leen CSS. */
export const THEME = {
	paper: '#e8eef2',
	paperRaised: '#ffffff',
	ink900: '#14243d',
	ink700: '#2c3f5c',
	ink600: '#4a6079',
	ink300: '#7a8fa3',
	ink200: '#c3d0dd',
	brand: '#1d40c0',
	brandHover: '#16307a',
	brandActive: '#102359',
	brandInk: '#16307a',
	brandSoft: '#d7e0f5',
	onBrand: '#ffffff',
	senal: '#ffc400',
	onSenal: '#14243d',
	disabledBg: '#dde5ec',
	disabledInk: '#7a8fa3',
	success: '#4e6b43',
	successDeep: '#31492b',
	successSoft: '#e4ecdf',
	caution: '#7a5f12',
	cautionSoft: '#f2e8c8',
	warning: '#96631a',
	warningSoft: '#f1e0c7',
	danger: '#9a3a26',
	dangerSoft: '#f3dcd6',
	corcho: '#cfa96f',
	marco: '#5d4126'
} as const;
// Paleta de 8 tintas apagadas para avatares (contraste AA con blanco).
// Vive acá para que ningún componente tenga hex sueltos.
/** 8 tintas apagadas de avatar con contraste AA sobre blanco (ver DIS-03). */
export const AVATAR_TINTAS = [
	'#4f5d78',
	'#57684c',
	'#75564a',
	'#4c6b66',
	'#655772',
	'#74644a',
	'#4a736d',
	'#754959'
] as const;
// Detalle decorativo de papelitos (clip, café, tierra): ilustración, no
// semántica. Vive acá para que ningún componente tenga hex sueltos.
/** Detalle decorativo de papelitos (ilustración, sin valor semántico). */
export const DETALLE = {
	tierra: '#1c1917',
	blanco: '#ffffff',
	ocre: '#b45309',
	plataClaro: '#d7dce2',
	plataMedio: '#9aa3ad',
	plataBorde: '#c3cad2',
	ranura: '#3c4148',
	cintaCruda: '#f0ebd2',
	sombraCafe: '#7a5428'
} as const;
