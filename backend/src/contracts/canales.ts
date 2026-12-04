// TYPE: Contract
// ROLE: Canales fijos del feed (CANAL-01).
// RESPONSIBILITY: Declarar el set cerrado de canales, sus etiquetas y sus
// Los canales no se administran: viven en código, no en tabla.
// DEFINED: CANALES, CANAL_LABELS, isCanal, OPERACIONES_MERCADO.

/**
 * Canales del feed. `general` es la charla suelta; `global` el canal oficial
 * de publicaciones; `sistema` es solo-lectura para usuarios (solo admin).
 */
export const CANALES = [
	'global',
	'general',
	'mercado',
	'eventos',
	'sistema'
] as const;

/** Canal válido del feed. */
export type Canal = (typeof CANALES)[number];

/** true si el valor es un canal conocido. */
export const isCanal = (v: unknown): v is Canal => {
	return typeof v === 'string' && (CANALES as readonly string[]).includes(v);
};

/** Etiqueta en español de cada canal (tabs del feed, selector de Publicar). */
export const CANAL_LABELS: Record<Canal, string> = {
	// En la interfaz el canal global se llama «Todo»: es la pestaña por defecto.
	'global': 'Todo',
	'general': 'General',
	'mercado': 'Mercado',
	'eventos': 'Eventos',
	'sistema': 'Sistema'
};

/** Operaciones válidas dentro del canal mercado (renglón `operacion`). */
export const OPERACIONES_MERCADO = [
	'compra',
	'venta',
	'permuta',
	'servicio',
	'trabajo'
] as const;

/** Operación válida del mercado. */
export type OperacionMercado = (typeof OPERACIONES_MERCADO)[number];

/** true si el valor es una operación del mercado. */
export const isOperacionMercado = (v: unknown): v is OperacionMercado => {
	return typeof v === 'string' && (OPERACIONES_MERCADO as readonly string[]).includes(v);
};
