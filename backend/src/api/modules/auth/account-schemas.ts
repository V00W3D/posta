// TYPE: Functional
// ROLE: Esquemas propios: credenciales y contratos de cuenta.
import { EmailSchema, PasswordSchema, PhoneValueSchema } from '../../../contracts/index.ts';
import { Contract } from '../../contract.ts';
import { enforceOrigin, requireSession } from '../../middleware/auth.ts';
import { and } from 'drizzle-orm';
import * as v from 'valibot';

/** Cadena corta con mensaje propio (atajo local de valibot). */
/** Símbolo exportado `str`. */
export const str = (min: number, max: number, msg: string) =>
	v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

// ── account-schemas.ts:  Contratos de credenciales propias. ──
/** Símbolo exportado `ChangePasswordInput`. */
export const ChangePasswordInput = v.object({
	actual: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
	nueva: PasswordSchema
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
	outcomes: { 200: okMessage, 409: 'En uso' },
	examples: [{ title: 'cambio propio', answers: {} }]
});

/** Changes the password checking the current one; keeps the current session. */
export const ChangePasswordContract = accountContract(
	'/me/contrasena',
	'PATCH',
	'Change my password.',
	ChangePasswordInput,
	v.looseObject({ cambiada: v.boolean(), cerradas: v.number() }),
	'Cambiada'
);

/** Cambia el contacto propio: email y/o teléfono con clave actual; dispara el código y queda sin verificar. */
export const UpdateContactContract = accountContract(
	'/me/contacto',
	'PATCH',
	'Change my email and/or phone (code required, stays unverified).',
	v.object({
		password: v.pipe(v.string(), v.minLength(1, 'la clave actual es obligatoria')),
		email: v.optional(EmailSchema),
		phone: v.optional(PhoneValueSchema)
	}),
	v.looseObject({ email: v.string(), email_verificado: v.boolean(), phone: v.nullable(v.string()), phone_verificado: v.boolean(), expires_in_secs: v.number() }),
	'Contacto actualizado'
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
