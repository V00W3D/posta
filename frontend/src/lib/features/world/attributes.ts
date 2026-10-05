// TYPE: Contract
// ROLE: Tipos del editor de atributos (el formulario valida con $lib/contracts).
// RESPONSIBILITY: Declarar AttributeEdit y el tope para la UI.
// MAIN OPERATION: no aplica (solo tipos y constantes).

import { ATTRIBUTE_LIMITS } from '../../contracts/limits.ts';

/** Un par clave/valor con visibilidad propia. */
export type AttributeEdit = {
	clave: string;
	valor: string;
	visible: boolean;
}

/** Tope del editor (re-export del límite único; MyData lo usa para el cupo). */
export const MAX_ATTRIBUTES = ATTRIBUTE_LIMITS.set.max;
