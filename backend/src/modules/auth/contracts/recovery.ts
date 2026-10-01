// TYPE: Contract
// ROLE: Contratos de recovery (pedido + reseteo).
// RESPONSIBILITY: Definir los esquemas de recovery con mensajes rioplatenses.
// DEFINED: RecoveryRequestInput y RecoveryResetInput.

import * as v from 'valibot';
import { ClaveSchema, EmailSchema } from 'posta-shared';
const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const RecoveryRequestInput = v.object({
	email: EmailSchema
});

export const RecoveryResetInput = v.object({
	token: str(1, 128, 'el token no puede estar vacío'),
	new_password: ClaveSchema,
	cerrar_sesiones: v.optional(v.boolean(), true)
});
