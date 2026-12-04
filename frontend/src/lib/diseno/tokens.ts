/*
TYPE: Contract
ROLE: Espejo runtime de los tokens de app.css para canvas y JS
RESPONSIBILITY: Exponer los hex del @theme como constantes para código que no lee CSS (canvas, SVG inline)
DEFINED: AVATAR_TINTAS
*/
// Paleta de 8 tintas apagadas para avatares (contraste AA con blanco).
// Vive acá para que ningún componente tenga hex sueltos.
/** 8 tintas apagadas de avatar con contraste AA sobre blanco (ver DIS-03). */
export const AVATAR_TINTAS = [
	'#4a3fb4',
	'#6a3fb0',
	'#3f58c4',
	'#8a3a9f',
	'#3a4fa8',
	'#5b46c8',
	'#7c3fae',
	'#4650b8'
] as const;
