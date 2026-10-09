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
	'#4f5d78',
	'#57684c',
	'#75564a',
	'#4c6b66',
	'#655772',
	'#74644a',
	'#4a736d',
	'#754959'
] as const;
