/**
 * @module avisos-ajustes
 * @description Tabla de avisos de /ajustes/avisos (UI-16): los tipos de
 *              SOC-13 con un interruptor (En la app). El backend (PRIV-04)
 *              guarda un booleano por tipo que corta el aviso en la app.
 *              Puro y testeable; el .svelte solo renderiza.
 */

import { NOTICE_KEYS, type NoticeKey } from '$lib/contracts/settings';

/** Tipo de aviso con clave del backend y título rioplatense. */
export type TipoAviso = {
	clave: NoticeKey;
	titulo: string;
}

/** Títulos rioplatenses por clave (lo propio del frontend; las claves y el orden vienen del backend). */
const TITULOS: Record<NoticeKey, string> = {
	seguidor_nuevo: 'Nuevo seguidor',
	solicitud_seguimiento: 'Solicitud de seguimiento',
	solicitud_aceptada: 'Solicitud aceptada',
	adhesion: 'Adhesiones',
	mensaje_posta: 'Mensajes en mis publicaciones',
	mensaje_directo: 'Mensajes directos',
	resuelta: 'PublicaciÃ³n resuelta',
	invitacion_grupo: 'Invitación a grupo',
	solicitud_grupo: 'Solicitud de grupo',
	moderacion: 'Moderación'
};

/** Los tipos de SOC-13: claves y orden del backend, títulos del frontend. */
export const TIPOS_AVISO: TipoAviso[] = NOTICE_KEYS.map((clave) => ({ clave, titulo: TITULOS[clave] }));

/** Mapa de avisos: clave del tipo → habilitado o no. */
export type MapaAvisos = Record<string, boolean>;

/**
 * Aplica un interruptor sin mutar el mapa original.
 * @param avisos - Mapa actual de avisos.
 * @param key - Clave del tipo a cambiar.
 * @param valor - Nuevo valor del interruptor.
 * @returns Mapa nuevo con el cambio aplicado.
 */
/** Símbolo exportado `alternarAviso`. */
export const alternarAviso = (avisos: MapaAvisos, key: string, valor: boolean): MapaAvisos => {
	return { ...avisos, [key]: valor };
}

/**
 * Arma el body del PATCH /me/ajustes para un interruptor.
 * @param avisos - Mapa actual de avisos.
 * @param key - Clave del tipo a cambiar.
 * @param valor - Nuevo valor del interruptor.
 * @returns Body con el mapa actualizado.
 */
/** Símbolo exportado `patchAvisos`. */
export const patchAvisos = (avisos: MapaAvisos, key: string, valor: boolean): { avisos: MapaAvisos } => {
	return { avisos: alternarAviso(avisos, key, valor) };
}
