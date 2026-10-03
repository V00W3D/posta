/**
 * @module avisos-ajustes
 * @description Tabla de avisos de /ajustes/avisos (UI-16): los 10 tipos de
 *              SOC-13 con interruptor por canal (En la app, Email). El backend
 *              (PRIV-04) guarda un booleano por tipo que corta el aviso en la
 *              app; el canal Email todavía no existe atrás, así que su columna
 *              se muestra deshabilitada. Puro y testeable; el .svelte solo renderiza.
 */

/** Tipo de aviso con clave del backend y título rioplatense. */
export type TipoAviso = {
	clave: string;
	titulo: string;
}

/** Los 10 tipos de SOC-13, en el mismo orden que el backend. */
export const TIPOS_AVISO: TipoAviso[] = [
	{ clave: 'seguidor_nuevo', titulo: 'Nuevo seguidor' },
	{ clave: 'solicitud_seguimiento', titulo: 'Solicitud de seguimiento' },
	{ clave: 'solicitud_aceptada', titulo: 'Solicitud aceptada' },
	{ clave: 'adhesion', titulo: 'Adhesiones' },
	{ clave: 'mensaje_posta', titulo: 'Mensajes en mis postas' },
	{ clave: 'mensaje_directo', titulo: 'Mensajes directos' },
	{ clave: 'resuelta', titulo: 'Posta resuelta' },
	{ clave: 'invitacion_grupo', titulo: 'Invitación a grupo' },
	{ clave: 'solicitud_grupo', titulo: 'Solicitud de grupo' },
	{ clave: 'moderacion', titulo: 'Moderación' }
];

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
