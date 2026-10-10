// GENERADO por bun scripts/gen.ts contracts — no editar a mano.
// Fuente única: backend/src/contracts/enums.ts (blocks marcados para espejo).
// Lo propio del frontend vive abajo, tras // @manual.

/** Motivos cerrados para reportar (MOD-01: lista del dueño). */
export const REPORT_REASON = ['spam', 'estafa', 'acoso', 'contenido_sexual', 'violencia', 'datos_personales', 'otro'] as const;

export type ReportReason = (typeof REPORT_REASON)[number];

// @manual
