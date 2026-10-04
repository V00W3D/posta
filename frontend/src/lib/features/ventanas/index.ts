// TYPE: Contract
// ROLE: API pública de la feature ventanas (única puerta entre features, RC-07).
// RESPONSIBILITY: Reexportar los símbolos que otras features pueden importar.
// DEFINED: motivos y validación de reporte UI-20.
export {
	MOTIVOS_REPORTE_UI,
	DETALLE_REPORTE_MAX,
	validarReporte,
	puedeEnviarReporte
} from './ventanas';
export type { MotivoReporteUi } from './ventanas';
