// TYPE: Functional
// ROLE: Mapa de rutas de auth: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 10 rutas de auth con mismos métodos, status, cuerpos y códigos.
// MAIN OPERATION: authRoutes monta register/login/logout/refresh/verify×4/recovery×2.

import { Hono } from 'hono';
import { vValidator } from '@hono/valibot-validator';
import { HTTPException } from 'hono/http-exception';
import { registerHandler } from './controllers/register.ts';
import { loginHandler } from './controllers/login.ts';
import { logoutHandler } from './controllers/logout.ts';
import { refreshHandler } from './controllers/refresh.ts';
import { verifyRequest, verifyConfirm } from './controllers/verify.ts';
import { recoveryRequestHandler } from './controllers/recovery-request.ts';
import { recoveryResetHandler } from './controllers/recovery-reset.ts';
import { requerirSesion, exigirOrigen } from './guard.ts';
import { RegisterInput } from './contracts/register.ts';
import { LoginInput } from './contracts/login.ts';
import { VerifyRequestInput, VerifyConfirmInput } from './contracts/verify.ts';
import { RecoveryRequestInput, RecoveryResetInput } from './contracts/recovery.ts';

// 400 VALIDATION con el mismo detalle que el parseo manual (campo: motivo; body si no hay ruta).
const gancho400 = (r: {
	success: boolean;
	issues?: Array<{ message: string; path?: Array<{ key?: unknown }> }>;
}) => {
	if (!r.success) {
		const detalle = (r.issues ?? [])
			.map((i) => {
				const path =
					(i.path ?? [])
						.map((p) => String(p.key ?? ''))
						.filter(Boolean)
						.join('.') || 'body';
				return `${path}: ${i.message}`;
			})
			.join('; ');
		throw new HTTPException(400, { message: `Datos inválidos: ${detalle}` });
	}
};

export function authRoutes(): Hono {
	const app = new Hono();
	app.post('/register', vValidator('json', RegisterInput, gancho400), registerHandler);
	app.post('/login', vValidator('json', LoginInput, gancho400), loginHandler);
	app.post(
		'/logout',
		(c, next) => {
			exigirOrigen(c);
			return next();
		},
		requerirSesion,
		logoutHandler
	);
	app.post('/auth/refresh', refreshHandler);
	app.post(
		'/verify/email/request',
		requerirSesion,
		vValidator('json', VerifyRequestInput, gancho400),
		verifyRequest('email_verification')
	);
	app.post(
		'/verify/phone/request',
		requerirSesion,
		vValidator('json', VerifyRequestInput, gancho400),
		verifyRequest('phone_verification')
	);
	app.post(
		'/verify/email/confirm',
		requerirSesion,
		vValidator('json', VerifyConfirmInput, gancho400),
		verifyConfirm('email_verification', 'vemail')
	);
	app.post(
		'/verify/phone/confirm',
		requerirSesion,
		vValidator('json', VerifyConfirmInput, gancho400),
		verifyConfirm('phone_verification', 'vphone')
	);
	app.post(
		'/recovery/request',
		vValidator('json', RecoveryRequestInput, gancho400),
		recoveryRequestHandler
	);
	app.post(
		'/recovery/reset',
		vValidator('json', RecoveryResetInput, gancho400),
		recoveryResetHandler
	);
	return app;
}
