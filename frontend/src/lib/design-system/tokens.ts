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
	paper: '#f4f1ea',
	paperSunken: '#ebe6db',
	paperRaised: '#fdfcf9',
	field: '#ffffff',
	fieldBorder: '#8a8376',
	fieldBorderHover: '#5b564b',
	fieldBorderFocus: '#1f5c4d',
	fieldDisabled: '#efebe2',
	ink100: '#ece8de',
	ink200: '#dad4c7',
	ink300: '#b7b0a2',
	ink400: '#8a8376',
	ink500: '#6f695c',
	ink600: '#5b564b',
	ink700: '#3f3b33',
	ink800: '#2b2823',
	ink900: '#1e1c18',
	brand: '#1f5c4d',
	brandHover: '#17463a',
	brandActive: '#103329',
	brandInk: '#1f5c4d',
	brandSoft: '#ddeae4',
	onBrand: '#ffffff',
	senal: '#1f5c4d',
	onSenal: '#ffffff',
	disabledBg: '#efebe2',
	disabledInk: '#8a8376',
	success: '#3f6b3a',
	successDeep: '#2c4d29',
	successSoft: '#e2ebdc',
	warning: '#8a5a12',
	warningSoft: '#f3e4c8',
	danger: '#a3281c',
	dangerSoft: '#f5dad3',
	info: '#2f5f7e',
	infoSoft: '#dce8ee',
	corcho: '#cfa96f',
	marco: '#5d4126',
	// Cubos del mapa (DIS-01): tapa luz, cara izquierda media, derecha sombra.
	cubePerson: ['#f0e7d2', '#e1d5bb', '#cfc1a3'],
	cubeBusiness: ['#d5e5dd', '#bfd4ca', '#a5bfb3'],
	cubeGroup: ['#ebd6bf', '#ddc3a6', '#c9ac8b'],
	cubePrivate: ['#e3dfd6', '#d3cec3', '#beb8ab'],
	suelo: '#ebe6db',
	calle: '#f7f4ee',
	linea: '#dad4c7'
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
