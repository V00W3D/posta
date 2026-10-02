// TYPE: Functional
// ROLE: Endpoints verify de auth (fábricas request/confirm por kind de verificación).
// RESPONSIBILITY: Concentrar la decisión verify por kind/columna sin SQL propio.
// MAIN OPERATION: verifyRequest/verifyConfirm — fábricas que usan los 4 endpoints verify.

import { usuarioDe } from '../guard.ts';
import { VerifyRequestInput, VerifyConfirmInput } from '../contracts/verify.ts';
import { pedirVerificacion, confirmarVerificacion, type VerifyKind } from '../services/verify.ts';
import { handler } from '../../../api/validation.ts';

// Pide el código de verificación para el kind dado; 200 {expires_in_secs}.
export const verifyRequest = (kind: VerifyKind) =>
	handler({
		body: VerifyRequestInput,
		handler: async (c, { body }) => {
			const me = usuarioDe(c);
			const secs = await pedirVerificacion(me.userId, kind, body.value);
			return c.json({ expires_in_secs: secs }, 200);
		},
	});

// Confirma el código: 200 {verified:true}, 400 mismo mensaje si no coincide/venció/se reusó, 429 al 5to fallo.
export const verifyConfirm = (kind: VerifyKind, columna: 'vemail' | 'vphone') =>
	handler({
		body: VerifyConfirmInput,
		handler: async (c, { body }) => {
			const me = usuarioDe(c);
			await confirmarVerificacion(me.userId, kind, columna, body.code);
			return c.json({ verified: true }, 200);
		},
	});
