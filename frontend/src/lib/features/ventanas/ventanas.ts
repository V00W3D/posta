/**
 * @module ventanas
 * @description Lógica pura de las ventanas globales UI-20 (reportar,
 *              confirmar, compartir, bloquear): motivos con explicación,
 *              validación del texto de confirmación y del detalle /200.
 *
 * @example
 * ```ts
 * import { REPORT_REASONS_UI, textoConfirmacionOk } from '$lib/features/ventanas/ventanas';
 * ```
 */

import { REPORT_REASON } from '../../contracts/enums.ts';

/** Motivo de reporte con su línea de explicación (radios de UI-20). */
export type ReportReasonUi = {
	valor: string;
	titulo: string;
	explicacion: string;
}

/** Los motivos de UI-20 con una línea de explicación cada uno. */
export const REPORT_REASONS_UI: ReportReasonUi[] = [
	{ valor: 'spam', titulo: 'Spam', explicacion: 'Publicidad no pedida o engañosa.' },
	{ valor: 'flood', titulo: 'Inunda el muro', explicacion: 'Repite lo mismo muchas veces para tapar el resto.' },
	{ valor: 'estafa', titulo: 'Estafa', explicacion: 'Intento de fraude o engaño.' },
	{ valor: 'acoso', titulo: 'Acoso', explicacion: 'Insultos o persecución a alguien.' },
	{ valor: 'contenido_sexual', titulo: 'Contenido sexual', explicacion: 'Material sexual no deseado.' },
	{ valor: 'violencia', titulo: 'Violencia', explicacion: 'Amenazas o apología de violencia.' },
	{ valor: 'datos_personales', titulo: 'Datos personales', explicacion: 'Expone datos privados de alguien.' },
	{ valor: 'otro', titulo: 'Otro', explicacion: 'Algo distinto a lo anterior.' }
];

/** Largo máximo del detalle opcional del reporte. */
export const REPORT_DETAIL_MAX = 200;

/** Valida el motivo + detalle del reporte; `null` si está todo bien. */
export const validateReport = (motivo: string, detalle: string): string | null => {
	if (!(REPORT_REASON as readonly string[]).includes(motivo)) return 'Elegí un motivo de la lista.';
	if (detalle.trim().length > REPORT_DETAIL_MAX)
		return 'El detalle entra en 200 caracteres.';
	return null;
}

/** El botón Enviar reporte solo habilita con motivo elegido y sin envío en curso (CA-UI-36-01). */
export const canSendReport = (motivo: string, enviando: boolean): boolean => {
	if (enviando) return false;
	return (REPORT_REASON as readonly string[]).includes(motivo);
}

/** El texto de confirmación coincide (comparación exacta, con trim). */
export const textoConfirmacionOk = (esperado: string | null, escrito: string): boolean => {
	if (!esperado) return true;
	return escrito.trim() === esperado;
}
