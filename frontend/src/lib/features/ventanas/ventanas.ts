/**
 * @module ventanas
 * @description Lógica pura de las ventanas globales UI-20 (reportar,
 *              confirmar, compartir, bloquear): motivos con explicación,
 *              validación del texto de confirmación y del detalle /200.
 *
 * @example
 * ```ts
 * import { MOTIVOS_REPORTE_UI, textoConfirmacionOk } from '$lib/features/ventanas/ventanas';
 * ```
 */

import { MOTIVO_REPORTE } from 'posta-shared';

/** Motivo de reporte con su línea de explicación (radios de UI-20). */
export type MotivoReporteUi = {
	valor: string;
	titulo: string;
	explicacion: string;
}

/** Los 7 motivos de UI-20 con una línea de explicación cada uno. */
export const MOTIVOS_REPORTE_UI: MotivoReporteUi[] = [
	{ valor: 'spam', titulo: 'Spam', explicacion: 'Publicidad no pedida o engañosa.' },
	{ valor: 'estafa', titulo: 'Estafa', explicacion: 'Intento de fraude o engaño.' },
	{ valor: 'acoso', titulo: 'Acoso', explicacion: 'Insultos o persecución a alguien.' },
	{ valor: 'contenido_sexual', titulo: 'Contenido sexual', explicacion: 'Material sexual no deseado.' },
	{ valor: 'violencia', titulo: 'Violencia', explicacion: 'Amenazas o apología de violencia.' },
	{ valor: 'datos_personales', titulo: 'Datos personales', explicacion: 'Expone datos privados de alguien.' },
	{ valor: 'otro', titulo: 'Otro', explicacion: 'Algo distinto a lo anterior.' }
];

/** Los valores cubren exactamente el enum compartido (ni uno más ni uno menos). */
export const motivosCubrenContrato = (): boolean => {
	const ui = new Set(MOTIVOS_REPORTE_UI.map((m) => m.valor));
	const contrato = new Set<string>(MOTIVO_REPORTE as readonly string[]);
	if (ui.size !== contrato.size) return false;
	for (const v of ui) if (!contrato.has(v)) return false;
	return true;
}

/** Largo máximo del detalle opcional del reporte. */
export const DETALLE_REPORTE_MAX = 200;

/** Valida el motivo + detalle del reporte; `null` si está todo bien. */
export const validarReporte = (motivo: string, detalle: string): string | null => {
	if (!(MOTIVO_REPORTE as readonly string[]).includes(motivo)) return 'Elegí un motivo de la lista.';
	if (detalle.trim().length > DETALLE_REPORTE_MAX)
		return 'El detalle entra en 200 caracteres.';
	return null;
}

/** El botón Enviar reporte solo habilita con motivo elegido y sin envío en curso (CA-UI-36-01). */
export const puedeEnviarReporte = (motivo: string, enviando: boolean): boolean => {
	if (enviando) return false;
	return (MOTIVO_REPORTE as readonly string[]).includes(motivo);
}

/** El texto de confirmación coincide (comparación exacta, con trim). */
export const textoConfirmacionOk = (esperado: string | null, escrito: string): boolean => {
	if (!esperado) return true;
	return escrito.trim() === esperado;
}
