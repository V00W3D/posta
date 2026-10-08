// GENERADO por bun scripts/gen-contracts.ts — no editar a mano.
// Fuente única: backend/src/contracts/reacciones.ts (blocks marcados para espejo).
// Lo propio del frontend vive abajo, tras // @manual.

// TYPE: Contract
// ROLE: Vocabulario único de reacciones con emoji (POST-15, sin likes textuales).
// RESPONSIBILITY: Declarar la lista cerrada de emojis y su predicado.
// DEFINED: REACTION_EMOJIS, ReactionEmoji, isReactionEmoji.
/** Emojis rápidos sugeridos (POST /postas/:id/reaccion acepta cualquier emoji). */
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

/** Un emoji de reacción válido (cualquier pictograma único). */
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

/** true si el valor es un único emoji (pictográfico, con secuencias ZWJ y variantes). */
export const isReactionEmoji = (t: unknown): t is ReactionEmoji => {
	if (typeof t !== 'string' || t.length === 0) return false;
	const seg = new Intl.Segmenter('es', { granularity: 'grapheme' });
	const g = [...seg.segment(t)];
	if (g.length !== 1) return false;
	return /^\p{Extended_Pictographic}(\uFE0F|\u200D\p{Extended_Pictographic}+)*$/u.test(t);
}

// @manual
