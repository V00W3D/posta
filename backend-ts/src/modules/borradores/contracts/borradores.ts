// TYPE: Contract
// ROLE: Contrato de borradores: turno del motor conversacional.
// RESPONSIBILITY: Definir el esquema del texto de cada turno.
// DEFINED: BorradorTurnoInput.

import * as v from 'valibot';

export const BorradorTurnoInput = v.object({
	texto: v.pipe(
		v.string(),
		v.minLength(1, 'el texto mide 1 a 2000 caracteres'),
		v.maxLength(2000, 'el texto mide 1 a 2000 caracteres')
	)
});
