// TYPE: Functional
// ROLE: Contratos de credenciales propias.
// RESPONSIBILITY: Inputs y contratos de clave/email/teléfono/baja.
// MAIN OPERATION: Ninguna; solo esquemas y contratos.

import * as v from 'valibot';
import { and } from 'drizzle-orm';
import { PasswordSchema, EmailSchema, PhoneValueSchema } from '../../../contracts/index.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import type { Contract } from '../../contract.ts';

/** Símbolo exportado `ChangePasswordInput`. */
export const ChangePasswordInput = v.object({
	actual: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
	nueva: PasswordSchema
});

/** Símbolo exportado `EmailChangeRequestInput`. */
export const EmailChangeRequestInput = v.object({
	password: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
	email: EmailSchema
});

/** Símbolo exportado `ConfirmEmailChangeInput`. */
export const ConfirmEmailChangeInput = v.object({
	code: v.pipe(v.string(), v.length(6, 'el código debe medir 6 dígitos'))
});

/** Símbolo exportado `ChangePhoneInput`. */
export const ChangePhoneInput = v.object({
	phone: PhoneValueSchema
});

/** Símbolo exportado `PhoneChangeRequestInput`. */
export const PhoneChangeRequestInput = v.object({
	password: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
	phone: PhoneValueSchema
});

/** Símbolo exportado `ConfirmPhoneChangeInput`. */
export const ConfirmPhoneChangeInput = v.object({
	code: v.pipe(v.string(), v.length(6, 'el código debe medir 6 dígitos'))
});

/** Símbolo exportado `SelfDeleteInput`. */
export const SelfDeleteInput = v.object({
	password: v.pipe(v.string(), v.minLength(1, 'la clave es obligatoria')),
	confirmacion: v.literal('BAJA', 'escribí BAJA para confirmar')
});


/**
 * Builds a session-write contract (origin + session, no quota).
 * Every account endpoint shares guards; only path, body and answers change.
 */
const accountContract = (
	path: string,
	method: 'POST' | 'PATCH' | 'DELETE',
	summary: string,
	schema: v.GenericSchema,
	answers: v.GenericSchema,
	okMessage: string
): Contract => ({
	path,
	method,
	summary,
	tags: ['auth'],
	guards: [enforceOrigin, requireSession],
	I: [{ from: 'body', schema }],
	O: answers,
	outcomes: { 200: okMessage, 400: 'Datos inválidos', 401: 'Sin sesión', 409: 'En uso', 429: 'Demasiados intentos' },
	examples: [{ title: 'cambio propio', answers: {}, code: 200 }]
});

/** Changes the password checking the current one; keeps the current session. */
export const ChangePasswordContract = accountContract(
	'/me/password',
	'PATCH',
	'Change my password.',
	ChangePasswordInput,
	v.looseObject({ cambiada: v.boolean(), cerradas: v.number() }),
	'Cambiada'
);

/** Asks to change the email: sends the code to the new address. */
export const RequestEmailChangeContract = accountContract(
	'/me/email/cambiar',
	'POST',
	'Ask to change my email.',
	EmailChangeRequestInput,
	v.looseObject({ expires_in_secs: v.number() }),
	'Código enviado'
);

/** Same email change under the canonical card path. */
export const RequestEmailChangeAliasContract = accountContract(
	'/me/email',
	'POST',
	'Ask to change my email (canonical).',
	EmailChangeRequestInput,
	v.looseObject({ expires_in_secs: v.number() }),
	'Código enviado'
);

/** Confirms the email change with the code; leaves vemail unverified. */
export const ConfirmEmailChangeContract = accountContract(
	'/me/email/confirmar',
	'POST',
	'Confirm my email change.',
	ConfirmEmailChangeInput,
	v.looseObject({ email: v.string() }),
	'Confirmado'
);

/** Changes the phone straight away and clears vphone. */
export const ChangePhoneContract = accountContract(
	'/me/phone',
	'PATCH',
	'Change my phone.',
	ChangePhoneInput,
	v.looseObject({ phone: v.string() }),
	'Cambiado'
);

/** Asks to change the phone: sends the code to the new number. */
export const RequestPhoneChangeContract = accountContract(
	'/me/telefono',
	'POST',
	'Ask to change my phone.',
	PhoneChangeRequestInput,
	v.looseObject({ expires_in_secs: v.number() }),
	'Código enviado'
);

/** Confirms the phone change with the code. */
export const ConfirmPhoneChangeContract = accountContract(
	'/me/telefono/confirmar',
	'POST',
	'Confirm my phone change.',
	ConfirmPhoneChangeInput,
	v.looseObject({ phone: v.string() }),
	'Confirmado'
);

/** Voluntary self-deletion: 30 days to restore, sessions revoked. */
export const SelfDeleteContract = accountContract(
	'/me',
	'DELETE',
	'Delete my own account.',
	SelfDeleteInput,
	v.looseObject({ baja: v.boolean(), dias_restaurar: v.number() }),
	'De baja'
);

/**
 * Shared email-change request: emits the code to the new address.
 * Shared email-change request: emits the code with the account logic below.
 */
