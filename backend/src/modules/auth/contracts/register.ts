// TYPE: Contract
// ROLE: Contrato del alta (validación + normalización).
// RESPONSIBILITY: Definir el esquema de register y su normalización (recorte, minúsculas).
// DEFINED: RegisterInput y normalizarRegister.

// Las reglas de cuenta (username, email, clave, teléfono, sexo, tipo) viven en
// posta-shared (FUND-02): misma regla, mismo mensaje, mismo campo que el frontend.

import * as v from 'valibot';
import {
	UsernameSchema,
	EmailSchema,
	ClaveSchema,
	TelefonoValorSchema,
	SexoSchema,
	TipoCuentaSchema,
	CUENTA_LIMITS
} from 'posta-shared';

const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const RegisterInput = v.object({
	username: UsernameSchema,
	email: EmailSchema,
	password: ClaveSchema,
	first_name: str(CUENTA_LIMITS.nombre.min, CUENTA_LIMITS.nombre.max, 'el nombre mide 1 a 100 caracteres'),
	middle_names: v.optional(
		v.pipe(v.array(v.string()), v.maxLength(CUENTA_LIMITS.segundosNombres.max, 'como mucho 10 segundos nombres')),
		[]
	),
	last_names: v.pipe(
		v.array(v.string()),
		v.minLength(CUENTA_LIMITS.apellidos.min, 'de 1 a 10 apellidos'),
		v.maxLength(CUENTA_LIMITS.apellidos.max, 'de 1 a 10 apellidos')
	),
	phone: v.optional(TelefonoValorSchema),
	sex: v.optional(SexoSchema),
	// LEG-01: consentimiento obligatorio. literal true → 400 con el campo si falta o es false.
	// Decisión documentada (no ley): menores de 13 se rechazan con checkbox "tengo 13+".
	acepta_terminos: v.pipe(
		v.boolean(),
		v.check((b) => b === true, 'acepta_terminos: tenés que aceptar los términos')
	),
	mayor_13: v.pipe(
		v.boolean(),
		v.check((b) => b === true, 'mayor_13: tenés que declarar que tenés 13 años o más')
	),
	tipo_cuenta: v.optional(TipoCuentaSchema, 'persona')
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
