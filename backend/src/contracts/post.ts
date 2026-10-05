// TYPE: Contract
// ROLE: Monedas aceptadas para la venta (fuente única del backend).
// RESPONSIBILITY: Declarar el catálogo CURRENCIES que valida el backend.
// DEFINED: CURRENCIES.

/** Monedas aceptadas para la venta (renglón `moneda` de la plantilla). */
export const CURRENCIES = ['ARS', 'USD', 'UYU', 'CLP', 'PEN', 'MXN', 'BRL', 'EUR'] as const;
