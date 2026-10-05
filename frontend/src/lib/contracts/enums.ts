// TYPE: Contract
// ROLE: Motivos de reporte duplicados para UX (fuente única: backend/src/contracts).
// RESPONSIBILITY: Duplicar solo REPORT_REASON, lo único de enums que usa el frontend.
// DEFINED: REPORT_REASON, ReportReason.

/** Motivos cerrados para reportar (MOD-01: lista del dueño). */
export const REPORT_REASON = ['spam', 'estafa', 'acoso', 'contenido_sexual', 'violencia', 'datos_personales', 'otro'] as const;
export type ReportReason = (typeof REPORT_REASON)[number];
