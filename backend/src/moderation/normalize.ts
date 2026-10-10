// TYPE: Pure
// ROLE: Normalization and euphemism list for moderation.
// RESPONSIBILITY: Make obfuscated text readable (leet, odd spacing, accents)
//   BEFORE any model sees it, and score known euphemisms. Deterministic,
//   no AI: cheap and never wrong.
// DEFINES: normalize, score, EUPHEMISMS, LEET.
/** Leet → letter map for de-obfuscation. */
export const LEET: Record<string, string> = {
	'4': 'a',
	'@': 'a',
	'3': 'e',
	'€': 'e',
	'1': 'i',
	'0': 'o',
	'*': 'o',
	'5': 's',
	'$': 's',
	'7': 't',
	'+': 't',
	'2': 'z'
};

/** Normalized term → suspicion weight (0-100). Lives here, not in the model. */
export const EUPHEMISMS: Record<string, number> = {
	'caldo de pollo': 90,
	'caldo de gallina': 90,
	cp: 90,
	acompanante: 40,
	'solo para adultos': 60,
	'mayores de 18': 30,
	'contenido caliente': 55,
	'sin ropa': 70,
	'al privado': 15,
	'pago por adelantado': 25,
	'sin preguntas': 35,
	discreto: 20,
	'masajes con final': 65,
	'masajes completos': 45,
	webcam: 35,
	packs: 30,
	'contenido exclusivo': 25
};

/**
 * Normalizes obfuscated text: lowercase, no accents, leet to letters,
 * collapsed spacing. `p0rn0 1nf4nt1l` → `porno infantil`.
 */
export const normalize = (raw: string): string => {
	const flat = raw
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '');
	const deleet = [...flat].map((ch) => LEET[ch] ?? ch).join('');
	return deleet
		.replace(/[^a-z0-9 ]/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
};

/** Suspicion points (0-100) and matched terms. */
export type Score = { points: number; terms: string[] };

/** Sums weights of euphemisms present in already-normalized text. */
export const score = (clean: string): Score => {
	const terms = Object.keys(EUPHEMISMS).filter((t) => clean.includes(t));
	const points = Math.min(
		100,
		terms.reduce((acc, t) => acc + (EUPHEMISMS[t] ?? 0), 0)
	);
	return { points, terms };
};
