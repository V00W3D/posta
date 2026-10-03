/**
 * @module campo-formulario — reglas de validación de campos DIS-08 (lógica pura testeable).
 * @description Cuándo validar (al salir, nunca mientras se escribe), a qué campo
 *   llevar el foco al enviar con errores, y utilidades del código de 6 casillas.
 */

// Propósito: la card prohíbe validar mientras se escribe; el error aparece al
// salir (blur). Si falla, se validaría de más y molestaría al escribir.
/** Dice si un evento justifica validar: solo `blur` y `submit`. */
export const debeValidar = (evento: 'input' | 'blur' | 'submit'): boolean => {
	return evento === 'blur' || evento === 'submit';
}

// Propósito: al enviar con errores el foco va al primer campo con error.
// Si falla, la persona con lector queda perdida entre los errores.
/** Devuelve el id del primer campo con error (orden del formulario). */
export const primerCampoConError = (errores: Record<string, string | undefined>): string | null => {
	for (const [id, mensaje] of Object.entries(errores)) {
		if (mensaje) return id;
	}
	return null;
}

/** Cantidad de casillas del código de verificación (fija por la card). */
export const LARGO_CODIGO = 6;

// Propósito: el código de 6 casillas solo acepta dígitos y avanza de a uno.
// Si falla, entran letras o el foco no avanza.
/** Limpia un pegado/tipeo quedándose solo con dígitos (máx. 6). */
export const normalizarCodigo = (valor: string): string => {
	return valor.replace(/\D/g, '').slice(0, LARGO_CODIGO);
}

/** Dice si el código está completo (6 dígitos). */
export const codigoCompleto = (valor: string): boolean => {
	return normalizarCodigo(valor).length === LARGO_CODIGO;
}
