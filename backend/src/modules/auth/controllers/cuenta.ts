// TYPE: Functional
// ROLE: Endpoints /me de credenciales propias (clave, email, teléfono).
// RESPONSIBILITY: Validar cuerpos y delegar a cuenta.ts sin SQL propio.
// MAIN OPERATION: passwordCambiar/emailCambiar/emailConfirmar/phoneCambiar/telefonoPedir/telefonoConfirmar — 200 o 400/409 por campo.

import { usuarioDe } from '../guard.ts';
import {
	PasswordCambiarInput,
	EmailCambiarInput,
	EmailConfirmarInput,
	TelefonoCambiarInput,
	TelefonoPedirInput,
	TelefonoConfirmarInput
} from '../contracts/cuenta.ts';
import { cambiarPassword, pedirCambioEmail, confirmarCambioEmail, cambiarTelefono, pedirCambioTelefono, confirmarCambioTelefono } from '../services/cuenta.ts';
import { handler } from '../../../api/validation.ts';

// Cambia la clave verificando la actual; conserva la sesión actual.
export const passwordCambiarHandler = handler({
	body: PasswordCambiarInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const cerradas = await cambiarPassword(me.userId, me.familyId, body.actual, body.nueva);
		return c.json({ cambiada: true, cerradas }, 200);
	}
});

// Pide el cambio de email: emite el código al email nuevo.
export const emailCambiarHandler = handler({
	body: EmailCambiarInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const secs = await pedirCambioEmail(me.userId, body.password, body.email);
		return c.json({ expires_in_secs: secs }, 200);
	}
});

// Confirma el cambio de email con el código; deja vemail sin verificar.
export const emailConfirmarHandler = handler({
	body: EmailConfirmarInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const email = await confirmarCambioEmail(me.userId, body.code);
		return c.json({ email }, 200);
	}
});

// Cambia el teléfono y limpia vphone.
export const phoneCambiarHandler = handler({
	body: TelefonoCambiarInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const phone = await cambiarTelefono(me.userId, body.phone);
		return c.json({ phone }, 200);
	}
});

// Pide el cambio de teléfono: emite el código al número nuevo.
export const telefonoPedirHandler = handler({
	body: TelefonoPedirInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const secs = await pedirCambioTelefono(me.userId, body.password, body.phone);
		return c.json({ expires_in_secs: secs }, 200);
	}
});

// Confirma el cambio de teléfono con el código; deja vphone sin verificar.
export const telefonoConfirmarHandler = handler({
	body: TelefonoConfirmarInput,
	handler: async (c, { body }) => {
		const me = usuarioDe(c);
		const phone = await confirmarCambioTelefono(me.userId, body.code);
		return c.json({ phone }, 200);
	}
});
