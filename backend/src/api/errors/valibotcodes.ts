// TYPE: Contract
// ROLE: Tabla de los tipos de issue de Valibot con su mensaje en español.
// RESPONSIBILITY: Nombrar cada `issue.type` que los esquemas producen y dar
// su plantilla rioplatense, para que el mapeo use nombres y no adivine.
// DEFINED: VALIBOT_CODES, ValibotCode.

/**
 * Tipos de issue de Valibot 1.5 que los esquemas del proyecto producen,
 * cada uno con su plantilla en español (`{e}` = lo esperado).
 * Los esquemas (`string`, `object`) fallan por tipo recibido;
 * las acciones (`min_length`, `regex`) fallan por requisito incumplido.
 */
/** Símbolo exportado `VALIBOT_CODES`. */
export const VALIBOT_CODES = {
	// Esquemas: el valor no es del tipo pedido.
	string: 'texto',
	number: 'número',
	boolean: 'booleano',
	bigint: 'entero grande',
	date: 'fecha',
	object: 'objeto',
	array: 'lista',
	record: 'registro',
	literal: 'valor {e}',
	picklist: 'uno de {e}',
	never: 'nunca válido',
	// Formatos de texto: el valor no tiene la forma pedida.
	uuid: 'uuid válido',
	email: 'email válido',
	url: 'URL válida',
	ipv4: 'IP válida',
	ipv6: 'IP válida',
	// Tamaños: el valor no mide lo pedido.
	min_length: 'de {e} caracteres o más',
	max_length: 'de {e} caracteres o menos',
	length: 'de {e} caracteres exactos',
	min_value: 'mayor o igual a {e}',
	max_value: 'menor o igual a {e}',
	// Contenido: el valor no cumple la regla.
	integer: 'número entero',
	regex: 'formato válido',
	check: 'valor válido',
	includes: 'valor válido'
} as const;

/** Un tipo de issue conocido de la tabla. */
export type ValibotCode = keyof typeof VALIBOT_CODES;
