// TYPE: Contract
// ROLE: Contrato del login (identidad + clave).
// RESPONSIBILITY: Definir el esquema de login con mensajes rioplatenses.
// DEFINED: LoginInput.

import * as v from 'valibot';
const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const LoginInput = v.object({
	identity: str(1, 320, 'la identidad no puede estar vacía'),
	password: v.pipe(v.string(), v.minLength(1, 'la clave no puede estar vacía')),
	recordarme: v.optional(v.boolean(), false)
});

export type LoginInput = v.InferInput<typeof LoginInput>;
