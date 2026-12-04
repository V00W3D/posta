// GENERADO por bun scripts/gen.ts contracts — no editar a mano.
// Fuente única: backend/src/contracts/enums.ts (blocks marcados para espejo).
// Lo propio del frontend vive abajo, tras // @manual.

/** Motivos para reportar: `spam` es publicidad no pedida y `flood` repetir lo mismo. */
export const REPORT_REASON = [
	'spam',
	'flood',
	'estafa',
	'acoso',
	'contenido_sexual',
	'violencia',
	'datos_personales',
	'otro'
] as const;

/** Un motivo de reporte válido. */
export type ReportReason = (typeof REPORT_REASON)[number];

// @manual
