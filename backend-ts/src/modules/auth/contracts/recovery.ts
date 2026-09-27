// TYPE: Contract
// ROLE: Contratos de recovery espejo de contracts/recovery.rs (pedido + reseteo).
// RESPONSIBILITY: Definir los esquemas de recovery con mensajes rioplatenses.
// DEFINED: RecoveryRequestInput y RecoveryResetInput.

import * as v from 'valibot';
const FUERTE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const RecoveryRequestInput = v.object({
	email: v.pipe(v.string(), v.email('dirección inválida'))
});

export const RecoveryResetInput = v.object({
	token: str(1, 128, 'el token no puede estar vacío'),
	new_password: v.pipe(
		v.string(),
		v.regex(FUERTE, 'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial')
	)
});
