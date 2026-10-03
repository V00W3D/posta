// TYPE: Functional
// ROLE: Reglas puras de la sección Seguridad de /ajustes (UI-14)
// RESPONSIBILITY: Decidir qué sesiones pueden cerrarse y validar la confirmación BAJA
// MAIN OPERATION: puedeCerrarSesion + bajaConfirmada

/**
 * La sesión actual se marca y no se cierra desde la lista.
 * @param actual - True si es la sesión actual.
 * @returns True si se puede cerrar esa sesión.
 */
/** Símbolo exportado `puedeCerrarSesion`. */
export const puedeCerrarSesion = (actual: boolean): boolean => {
	return !actual;
}

/**
 * La baja exige escribir BAJA en mayúsculas (sin espacios de más).
 * @param texto - Texto de confirmación escrito.
 * @returns True si la confirmación es válida.
 */
/** Símbolo exportado `bajaConfirmada`. */
export const bajaConfirmada = (texto: string): boolean => {
	return texto.trim() === 'BAJA';
}
