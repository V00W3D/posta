// TYPE: Contract
// ROLE: Contrato del login (identificador + clave).
// RESPONSIBILITY: Definir el esquema de login con mensajes rioplatenses.
// DEFINED: LoginInput.

import * as v from 'valibot';
import { CUENTA_LIMITS } from 'posta-shared';

export const LoginInput = v.object({
	identifier: v.pipe(
		v.string(),
		v.minLength(1, 'la identidad no puede estar vacía'),
		v.maxLength(CUENTA_LIMITS.email.max, 'la identidad no puede estar vacía')
	),
	password: v.pipe(v.string(), v.minLength(1, 'la clave no puede estar vacía')),
	recordarme: v.optional(v.boolean(), false)
});

export type LoginInput = v.InferInput<typeof LoginInput>;
