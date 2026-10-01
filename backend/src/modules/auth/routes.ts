// TYPE: Functional
// ROLE: Mapa de rutas de auth: método+path → middlewares+handler, sin lógica propia.
// RESPONSIBILITY: Declarar las rutas de auth con mismos métodos, status, cuerpos y códigos.
// MAIN OPERATION: authRoutes monta register/login/logout/me/verify×4/recovery×2/sesiones×3/cuenta×4/baja propia (sin /auth/refresh: FUND-01).

import { sesionCerrarUnaHandler, sesionesCerrarOtrasHandler, sesionesListarHandler } from './controllers/sesiones.ts';
import { passwordCambiarHandler, emailCambiarHandler, emailConfirmarHandler, phoneCambiarHandler, telefonoPedirHandler, telefonoConfirmarHandler } from './controllers/cuenta.ts';
import { bajaPropiaHandler } from './controllers/baja.ts';
import { perfilEditarHandler } from './controllers/perfil.ts';

import { Hono } from 'hono';
import { registerHandler } from './controllers/register.ts';
import { registerAuthHandler } from './controllers/register-auth.ts';
import { loginHandler } from './controllers/login.ts';
import { logoutHandler } from './controllers/logout.ts';
import { meHandler } from './controllers/me.ts';
import { verifyRequest, verifyConfirm } from './controllers/verify.ts';
import { recoveryRequestHandler } from './controllers/recovery-request.ts';
import { recoveryResetHandler } from './controllers/recovery-reset.ts';
import { requerirSesion, exigirOrigen } from './guard.ts';
import { limitar } from './services/limites.ts';
import { ajustesGetHandler, ajustesPatchHandler } from '../privacidad/ajustes-routes.ts';
import { datosDescargarHandler, datosDescargarPorIdHandler, datosPedirHandler } from '../privacidad/datos-routes.ts';

export function authRoutes(): Hono {
	const app = new Hono();
	app.post('/register', exigirOrigen, limitar('register'), ...registerHandler);
	app.post('/auth/register', exigirOrigen, limitar('register'), ...registerAuthHandler);
	app.post('/login', exigirOrigen, limitar('login'), ...loginHandler); // alias de compat: canónica /auth/login (AUTH-02).
	app.post('/auth/login', exigirOrigen, limitar('login'), ...loginHandler); // AUTH-02: ruta canónica de la card.
	app.get('/auth/me', requerirSesion, ...meHandler);
	app.post('/logout', exigirOrigen, ...logoutHandler);
	app.post(
		'/auth/verify/email/send',
		exigirOrigen,
		requerirSesion,
		limitar('verify'),
		...verifyRequest('email_verify')
	);
	app.post(
		'/auth/verify/phone/send',
		exigirOrigen,
		requerirSesion,
		limitar('verify'),
		...verifyRequest('phone_verify')
	);
	app.post(
		'/auth/verify/email/confirm',
		exigirOrigen,
		requerirSesion,
		limitar('verify'),
		...verifyConfirm('email_verify', 'vemail')
	);
	app.post(
		'/auth/verify/phone/confirm',
		exigirOrigen,
		requerirSesion,
		limitar('verify'),
		...verifyConfirm('phone_verify', 'vphone')
	);
	app.post('/recovery/request', exigirOrigen, limitar('recovery'), ...recoveryRequestHandler);
	app.post('/account-recovery', exigirOrigen, limitar('recovery'), ...recoveryRequestHandler); // AUTH-10: ruta canónica de la card (alias de compat: /recovery/request).
	app.post('/account-recovery/reset', exigirOrigen, limitar('recovery'), ...recoveryResetHandler); // AUTH-11: ruta canónica de la card (alias de compat: /recovery/reset).
	app.post('/recovery/reset', exigirOrigen, limitar('recovery'), ...recoveryResetHandler);
	app.get('/me/sesiones', requerirSesion, ...sesionesListarHandler);
	app.delete('/me/sesiones', exigirOrigen, requerirSesion, ...sesionesCerrarOtrasHandler);
	app.delete('/me/sesiones/:familia', exigirOrigen, requerirSesion, ...sesionCerrarUnaHandler);
	app.patch('/me/password', exigirOrigen, requerirSesion, ...passwordCambiarHandler);
	app.post('/me/email/cambiar', exigirOrigen, requerirSesion, ...emailCambiarHandler);
	app.post('/me/email', exigirOrigen, requerirSesion, ...emailCambiarHandler); // AUTH-15: ruta canónica de la card (alias de compat: /me/email/cambiar).
	app.post('/me/email/confirmar', exigirOrigen, requerirSesion, ...emailConfirmarHandler);
	app.patch('/me/phone', exigirOrigen, requerirSesion, ...phoneCambiarHandler);
	app.patch('/me/perfil', exigirOrigen, requerirSesion, ...perfilEditarHandler);
	app.post('/me/telefono', exigirOrigen, requerirSesion, ...telefonoPedirHandler);
	app.post('/me/telefono/confirmar', exigirOrigen, requerirSesion, ...telefonoConfirmarHandler);
	app.delete('/me', exigirOrigen, requerirSesion, ...bajaPropiaHandler);
	app.get('/me/ajustes', requerirSesion, ...ajustesGetHandler);
	app.patch('/me/ajustes', exigirOrigen, requerirSesion, ...ajustesPatchHandler);
	app.post('/me/exportar', exigirOrigen, requerirSesion, ...datosPedirHandler); // PRIV-05: ruta canónica de la card.
	app.get('/me/exportar/:id', requerirSesion, ...datosDescargarPorIdHandler); // PRIV-05: ruta canónica de la card.
	app.post('/me/datos', exigirOrigen, requerirSesion, ...datosPedirHandler); // alias de compat: canónica /me/exportar (PRIV-05).
	app.get('/me/datos', requerirSesion, ...datosDescargarHandler); // alias de compat: canónica /me/exportar/:id (PRIV-05).
	return app;
}
