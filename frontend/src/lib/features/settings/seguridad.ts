// TYPE: Functional
// ROLE: Reglas puras de la sección Seguridad de /ajustes (UI-14)
// RESPONSIBILITY: Decidir qué sesiones pueden cerrarse y validar la confirmación BAJA
// MAIN OPERATION: puedeCerrarSesion

/**
 * La sesión actual se marca y no se cierra desde la lista.
 * @param actual - True si es la sesión actual.
 * @returns True si se puede cerrar esa sesión.
 */
/** Símbolo exportado `puedeCerrarSesion`. */
export const puedeCerrarSesion = (actual: boolean): boolean => {
	return !actual;
}

