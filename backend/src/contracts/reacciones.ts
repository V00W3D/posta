// TYPE: Contract
// ROLE: Vocabulario único de reacciones con emoji (POST-15, sin likes textuales).
// RESPONSIBILITY: Declarar la lista cerrada de emojis y su predicado.
// DEFINED: REACTION_EMOJIS, isReactionEmoji, reactionType.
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

/** Un emoji de reacción válido (uno de la lista cerrada). */
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

/** true si el valor es un emoji de la lista cerrada. */
export const isReactionEmoji = (t: unknown): t is ReactionEmoji => {
	return typeof t === 'string' && (REACTION_EMOJIS as readonly string[]).includes(t);
}

/** Tipo de interacción en posta_interacciones para un emoji. */
export const reactionType = (emoji: ReactionEmoji): string => {
	return `reaccion:${emoji}`;
}
