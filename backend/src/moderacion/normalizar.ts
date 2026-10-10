// TYPE: Pure
// ROLE: Normalización y lista de eufemismos para moderación.
// RESPONSIBILITY: Volver legible el texto ofuscado (leet, espacios raros,
//   tildes) ANTES de que lo mire cualquier modelo, y puntuar eufemismos
//   conocidos. Determinista, sin IA: barato y sin errores.
// DEFINES: normalizar, puntuar, EUFEMISMOS, LeetMap.
/** Tabla leet → letra para desofuscar. */
export const LEET: Record<string, string> = {
	'4': 'a', '@': 'a', '3': 'e', '€': 'e', '1': 'i', '0': 'o', '*': 'o', '5': 's', '$': 's', '7': 't', '+': 't', '2': 'z'
};

/** Término normalizado → peso de sospecha (0-100). Vive acá, no en el modelo. */
export const EUFEMISMOS: Record<string, number> = {
	'caldo de pollo': 90,
	'caldo de gallina': 90,
	'cp': 90,
	'acompanante': 40,
	'solo para adultos': 60,
	'mayores de 18': 30,
	'contenido caliente': 55,
	'sin ropa': 70,
	'al privado': 15,
	'pago por adelantado': 25,
	'sin preguntas': 35,
	'discreto': 20,
	'masajes con final': 65,
	'masajes completos': 45,
	'webcam': 35,
	'packs': 30,
	'contenido exclusivo': 25
};

/**
 * Normaliza texto ofuscado: minúsculas, sin tildes, leet a letras,
 * espacios y puntuación colapsados. `p0rn0 1nf4nt1l` → `porno infantil`.
 */
export const normalizar = (crudo: string): string => {
	const sinTildes = crudo
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '');
	const sinLeet = [...sinTildes].map((ch) => LEET[ch] ?? ch).join('');
	return sinLeet
		.replace(/[^a-z0-9 ]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
};

/** Puntos de sospecha (0-100) y términos hallados. */
export type Puntaje = { puntos: number; terminos: string[] };

/** Suma pesos de eufemismos presentes en el texto ya normalizado. */
export const puntuar = (norma: string): Puntaje => {
	const terminos = Object.keys(EUFEMISMOS).filter((t) => norma.includes(t));
	const puntos = Math.min(
		100,
		terminos.reduce((acc, t) => acc + (EUFEMISMOS[t] ?? 0), 0)
	);
	return { puntos, terminos };
};
