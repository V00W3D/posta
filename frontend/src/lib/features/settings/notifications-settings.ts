/**
 * @module avisos-ajustes
 * @description Tabla de avisos de /ajustes/avisos (UI-16): los 10 tipos de
 *              SOC-13 con interruptor por canal (En la app, Email). El backend
 *              (PRIV-04) guarda un booleano por tipo que corta el aviso en la
 *              app; el canal Email todavía no existe atrás, así que su columna
 *              se muestra deshabilitada. Puro y testeable; el .svelte solo renderiza.
 */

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

export type MapaAvisos = Record<string, boolean>;

/** Propósito: aplica un interruptor sin mutar el mapa original. */
export const alternarAviso = (avisos: MapaAvisos, clave: string, valor: boolean): MapaAvisos => {
	return { ...avisos, [clave]: valor };
}

/** Propósito: arma el body del PATCH /me/ajustes para un interruptor. */
export const patchAvisos = (avisos: MapaAvisos, clave: string, valor: boolean): { avisos: MapaAvisos } => {
	return { avisos: alternarAviso(avisos, clave, valor) };
}
