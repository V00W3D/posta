// TYPE: Functional
// ROLE: Reglas puras de atributos libres del perfil (cliente).
// RESPONSIBILITY: Validar y normalizar el set de atributos antes del PUT.
// MAIN OPERATION: validarSetAtributos normaliza claves y rechaza lo inválido.

/** Un par clave/valor con visibilidad propia. */
export interface AtributoEdit {
	clave: string;
	valor: string;
	visible: boolean;
}

export const MAX_ATRIBUTOS = 20;

/** Normaliza la clave: trim + minúsculas (agrupa "Guiso"/"guiso"). */
export function normalizarClave(clave: string): string {
	return clave.trim().toLowerCase();
}

/** Valida el set completo; devuelve error rioplatense o null si está bien. */
export function validarSetAtributos(items: AtributoEdit[]): string | null {
	if (items.length > MAX_ATRIBUTOS) return `Como mucho ${MAX_ATRIBUTOS} datos`;
	const vistos = new Set<string>();
	for (let i = 0; i < items.length; i++) {
		const clave = normalizarClave(items[i].clave);
		const valor = items[i].valor.trim();
		if (clave.length < 1 || clave.length > 30) return `La fila ${i + 1}: la clave va de 1 a 30 caracteres`;
		if (valor.length < 1 || valor.length > 30) return `La fila ${i + 1}: el valor va de 1 a 30 caracteres`;
		if (vistos.has(clave)) return `La fila ${i + 1}: la clave «${clave}» está repetida`;
		vistos.add(clave);
	}
	return null;
}

/** Normaliza el set para el PUT (claves en minúsculas, valores con trim). */
export function normalizarSet(items: AtributoEdit[]): AtributoEdit[] {
	return items.map((a) => ({ clave: normalizarClave(a.clave), valor: a.valor.trim(), visible: a.visible }));
}

/** true si el terreno muestra ese par (para el reagrupado del mapa). */
export function coincideAtributo(
	atributos: Array<{ clave: string; valor: string }>,
	clave: string,
	valor: string
): boolean {
	return atributos.some((a) => a.clave === clave && a.valor === valor);
}
