// TYPE: Functional
// ROLE: Reglas puras de la sección Seguridad de /ajustes (UI-14)
// RESPONSIBILITY: Decidir qué sesiones pueden cerrarse y validar la confirmación BAJA
// MAIN OPERATION: puedeCerrarSesion + bajaConfirmada

/** Propósito: la sesión actual se marca y no se cierra desde la lista (CA-UI-14-01). */
export const puedeCerrarSesion = (actual: boolean): boolean => {
	return !actual;
}

/** Propósito: la baja exige escribir BAJA en mayúsculas (sin espacios de más). */
export const bajaConfirmada = (texto: string): boolean => {
	return texto.trim() === 'BAJA';
}
