// TYPE: Contract
// ROLE: Lista cerrada de emojis duplicada para UX (fuente única: backend/src/contracts/reacciones).
// RESPONSIBILITY: Duplicar la lista solo-lectura de emojis (paridad con backend).
// DEFINED: REACTION_EMOJIS.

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
