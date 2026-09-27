// TYPE: Functional
// ROLE: Mapa de rutas de auth: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 10 rutas de auth con mismos métodos, status, cuerpos y códigos.
// MAIN OPERATION: authRoutes monta register/login/logout/refresh/verify×4/recovery×2.

import { Hono } from 'hono';
import { registerHandler } from './controllers/register.ts';
import { loginHandler } from './controllers/login.ts';
import { logoutHandler } from './controllers/logout.ts';
import { refreshHandler } from './controllers/refresh.ts';
import { verifyRequest, verifyConfirm } from './controllers/verify.ts';
import { recoveryRequestHandler } from './controllers/recovery-request.ts';
import { recoveryResetHandler } from './controllers/recovery-reset.ts';
import { requerirSesion, exigirOrigen } from './guard.ts';

export function authRoutes(): Hono {
	const app = new Hono();
	app.post('/register', ...registerHandler);
	app.post('/login', ...loginHandler);
	app.post(
		'/logout',
		(c, next) => {
			exigirOrigen(c);
			return next();
		},
		requerirSesion,
		...logoutHandler
	);
	app.post('/auth/refresh', ...refreshHandler);
	app.post('/verify/email/request', requerirSesion, ...verifyRequest('email_verification'));
	app.post('/verify/phone/request', requerirSesion, ...verifyRequest('phone_verification'));
	app.post(
		'/verify/email/confirm',
		requerirSesion,
		...verifyConfirm('email_verification', 'vemail')
	);
	app.post(
		'/verify/phone/confirm',
		requerirSesion,
		...verifyConfirm('phone_verification', 'vphone')
	);
	app.post('/recovery/request', ...recoveryRequestHandler);
	app.post('/recovery/reset', ...recoveryResetHandler);
	return app;
}
