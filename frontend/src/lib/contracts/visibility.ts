// GENERADO por bun scripts/gen-contracts.ts — no editar a mano.
// Fuente única: backend/src/contracts/post.ts (blocks marcados para espejo).
// Lo propio del frontend vive abajo, tras // @manual.

/**
 * Niveles de visibilidad de postas (lista única de PRIV-01; el predicado
 * de visibility.ts y la validación la usan, nadie la copia).
 */
export const POST_VISIBILITY_LEVELS = [
	'publica',
	'seguidores',
	'cercanos',
	'grupo',
	'personalizada',
	'solo_yo',
	'amigos',
	'mejores',
	'pareja'
] as const;

/** Nivel de visibilidad de una posta. */
export type PostVisibilityLevel = (typeof POST_VISIBILITY_LEVELS)[number];

// @manual
