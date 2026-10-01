// TYPE: Contract
// ROLE: Contratos de cambio de credenciales propias (/me/*).
// RESPONSIBILITY: Definir los esquemas de password, email y teléfono con mensajes rioplatenses.
// DEFINED: PasswordCambiarInput, EmailCambiarInput, EmailConfirmarInput, TelefonoCambiarInput, TelefonoPedirInput, TelefonoConfirmarInput, BajaPropiaInput.

import * as v from 'valibot';
import { ClaveSchema, EmailSchema, TelefonoValorSchema } from '../../../../../shared/src/esquemas.ts';

export const PasswordCambiarInput = v.object({
	actual: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
	nueva: ClaveSchema
});

export const EmailCambiarInput = v.object({
	password: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
	email: EmailSchema
});

export const EmailConfirmarInput = v.object({
	code: v.pipe(v.string(), v.length(6, 'el código mide 6 dígitos'))
});

export const TelefonoCambiarInput = v.object({
	phone: TelefonoValorSchema
});

export const TelefonoPedirInput = v.object({
	password: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
	phone: TelefonoValorSchema
});

export const TelefonoConfirmarInput = v.object({
	code: v.pipe(v.string(), v.length(6, 'el código mide 6 dígitos'))
});

export const BajaPropiaInput = v.object({
	password: v.pipe(v.string(), v.minLength(1, 'la clave es obligatoria')),
	confirmacion: v.literal('BAJA', 'escribí BAJA para confirmar')
});
