// TYPE: Contract
// ROLE: API pública de la feature ventanas (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: motivos y validación de reporte UI-20.
export {
	REPORT_REASONS_UI,
	REPORT_DETAIL_MAX,
	validateReport,
	canSendReport
} from './ventanas';
/** Tipos públicos de ventanas. */
export type { ReportReasonUi } from './ventanas';
export { default as CompartirModal } from './CompartirModal.svelte';
