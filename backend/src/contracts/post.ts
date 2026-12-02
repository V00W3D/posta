// TYPE: Contract
// ROLE: Monedas aceptadas para la venta (fuente única del backend).
// RESPONSIBILITY: Declarar el catálogo CURRENCIES que valida el backend.
// DEFINED: CURRENCIES.

/** Monedas aceptadas para la venta (renglón `moneda` de la plantilla). */
export const CURRENCIES = ['ARS', 'USD', 'UYU', 'CLP', 'PEN', 'MXN', 'BRL', 'EUR'] as const;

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
