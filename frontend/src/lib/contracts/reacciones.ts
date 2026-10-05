// TYPE: Contract
// ROLE: Lista cerrada de emojis duplicada para UX (fuente única: backend/src/contracts/reacciones).
// RESPONSIBILITY: Duplicar la lista solo-lectura de emojis (paridad con backend).
// DEFINED: REACTION_EMOJIS, isReactionEmoji.

/** Los 10 emojis válidos (POST /postas/:id/reaccion). Solo emojis, sin texto. */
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
