// TYPE: Contract
// ROLE: Contrato del alta (validación + normalización).
// RESPONSIBILITY: Definir el esquema de register y su normalización (recorte, minúsculas).
// DEFINED: RegisterInput y normalizarRegister.

import * as v from 'valibot';
const FUERTE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const RegisterInput = v.object({
	username: str(3, 30, 'el usuario mide 3 a 30 caracteres'),
	email: v.pipe(v.string(), v.email('dirección inválida')),
	password: v.pipe(
		v.string(),
		v.regex(FUERTE, 'la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial')
	),
	first_name: str(1, 100, 'el nombre mide 1 a 100 caracteres'),
	middle_names: v.optional(
		v.pipe(v.array(v.string()), v.maxLength(10, 'como mucho 10 segundos nombres')),
		[]
	),
	last_names: v.pipe(
		v.array(v.string()),
		v.minLength(1, 'de 1 a 10 apellidos'),
		v.maxLength(10, 'de 1 a 10 apellidos')
	),
	phone: v.optional(
		v.pipe(
			v.string(),
			v.minLength(
				7,
				'el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis'
			),
			v.maxLength(
				20,
				'el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis'
			),
			v.regex(
				/^[+0-9\- ()]+$/,
				'el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis'
			)
		)
	),
	sex: v.optional(
		v.picklist(['masculino', 'femenino', 'otro'], 'el sexo vale masculino, femenino u otro')
	),
	tipo_cuenta: v.optional(
		v.picklist(['persona', 'empresa'], 'el tipo de cuenta vale persona o empresa'),
		'persona'
	)
});

export type RegisterInput = v.InferInput<typeof RegisterInput>;

/** Normaliza el register (recorta, email en minúsculas, listas limpias). */
export function normalizarRegister(val: RegisterInput): RegisterInput {
	const limpio = (s: string) => s.trim();
	return {
		...val,
		username: limpio(val.username),
		email: val.email.trim().toLowerCase(),
		first_name: limpio(val.first_name),
		middle_names: (val.middle_names ?? []).map(limpio).filter(Boolean),
		last_names: val.last_names.map(limpio).filter(Boolean),
		phone: val.phone?.trim() ? val.phone.trim() : undefined,
		tipo_cuenta: val.tipo_cuenta ?? 'persona'
	};
}
