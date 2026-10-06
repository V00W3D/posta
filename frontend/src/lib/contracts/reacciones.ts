// TYPE: Contract
// ROLE: Lista cerrada de emojis duplicada para UX (fuente única: backend/src/contracts/reacciones).
// RESPONSIBILITY: Duplicar la lista solo-lectura de emojis (paridad con backend).
// DEFINED: REACTION_EMOJIS.

/** Emojis rápidos sugeridos. El backend acepta cualquier emoji único. */
export const REACTION_EMOJIS = [
	'❤️',
	'👍',
	'👏',
	'😄',
	'😮',
	'😢',
	'😡',
	'🙏',
	'🔥',
	'🎉'
] as const;

/** true si el valor es un único emoji (pictográfico, con secuencias ZWJ y variantes). */
export const isReactionEmoji = (t: unknown): boolean => {
	if (typeof t !== 'string' || t.length === 0) return false;
	const seg = new Intl.Segmenter('es', { granularity: 'grapheme' });
	const g = [...seg.segment(t)];
	if (g.length !== 1) return false;
	return /^\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic}+)*$/u.test(t);
}
