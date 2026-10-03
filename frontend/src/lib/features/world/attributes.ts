// TYPE: Contract
// ROLE: Tipos del editor de atributos (el formulario valida con posta-shared).
// RESPONSIBILITY: Declarar AtributoEdit y el tope para la UI.
// MAIN OPERATION: no aplica (solo tipos y constantes).

import { ATTRIBUTE_LIMITS } from 'posta-shared';

/** Un par clave/valor con visibilidad propia. */
export type AtributoEdit = {
	clave: string;
	valor: string;
	visible: boolean;
}

/** Tope del editor (re-export del límite único; MisDatos lo usa para el cupo). */
export const MAX_ATRIBUTOS = ATTRIBUTE_LIMITS.set.max;
