// TYPE: Contract
// ROLE: Tipos del editor de atributos (el formulario valida con posta-shared).
// RESPONSIBILITY: Declarar AtributoEdit y el tope para la UI.
// MAIN OPERATION: no aplica (solo tipos y constantes).

/** Un par clave/valor con visibilidad propia. */
export interface AtributoEdit {
	clave: string;
	valor: string;
	visible: boolean;
}

export const MAX_ATRIBUTOS = 20;
