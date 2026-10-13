// TYPE: Functional
// ROLE: ver marcador original abajo.
// RESPONSIBILITY: extraído de logic.ts (R4: un archivo por responsabilidad).

/**
 * Props de reacciones compartidas por PostNote y PostNoteStats (G3: una sola
 * declaración; el cableado FeedCard/PostExpandido varía en guardias y se queda local).
 */

/** Quién reaccionó por emoji con fecha ISO (misma forma que el backend). */
export type Reactors = Record<string, { username: string; created_at: string }[]>;

/** Seis props de reacciones que PostNote pasa tal cual a PostNoteStats. */
export type ReactionProps = {
	reactionCounts?: Record<string, number>;
	reactionMine?: string[];
	reactionReactors?: Reactors | null;
	reactionPostId?: string | null;
	onToggleReaction?: (emoji: string) => void;
	onComentarios?: () => void;
};
