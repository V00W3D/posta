// TYPE: Functional
// ROLE: Mapa de rutas de auth: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 9 rutas de auth con mismos métodos, status, cuerpos y códigos.
// MAIN OPERATION: authRoutes monta register/login/logout/me/verify×4/recovery×2 (sin /auth/refresh: FUND-01).

import { Hono } from 'hono';
import { registerHandler } from './controllers/register.ts';
import { loginHandler } from './controllers/login.ts';
import { logoutHandler } from './controllers/logout.ts';
import { meHandler } from './controllers/me.ts';
import { verifyRequest, verifyConfirm } from './controllers/verify.ts';
import { recoveryRequestHandler } from './controllers/recovery-request.ts';
import { recoveryResetHandler } from './controllers/recovery-reset.ts';
import { requerirSesion, exigirOrigen } from './guard.ts';

export function authRoutes(): Hono {
	const app = new Hono();
	app.post('/register', exigirOrigen, ...registerHandler);
	app.post('/login', exigirOrigen, ...loginHandler);
	app.get('/auth/me', requerirSesion, ...meHandler);
	app.post('/logout', exigirOrigen, requerirSesion, ...logoutHandler);
	app.post(
		'/verify/email/request',
		exigirOrigen,
		requerirSesion,
		...verifyRequest('verify_email')
	);
	app.post(
		'/verify/phone/request',
		exigirOrigen,
		requerirSesion,
		...verifyRequest('verify_phone')
	);
	app.post(
		'/verify/email/confirm',
		exigirOrigen,
		requerirSesion,
		...verifyConfirm('verify_email', 'vemail')
	);
	app.post(
		'/verify/phone/confirm',
		exigirOrigen,
		requerirSesion,
		...verifyConfirm('verify_phone', 'vphone')
	);
	app.post('/recovery/request', exigirOrigen, ...recoveryRequestHandler);
	app.post('/recovery/reset', exigirOrigen, ...recoveryResetHandler);
	return app;
}
