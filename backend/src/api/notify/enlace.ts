// TYPE: Functional
// ROLE: Enlaces absolutos que viajan en los correos.
// RESPONSIBILITY: Resolver el sitio de la app y armar el enlace de
//                 verificación con un solo formato.
// MAIN OPERATION: sitioApp() elige la primera URL no local de
//                 FRONTEND_URL; enlaceVerificacion(token) cuelga /verificar.
//
// Una sola función porque el correo de alta y el de cambio de email armaban el
// enlace por su cuenta: uno partía la lista de orígenes y el otro no, así que
// con `FRONTEND_URL` de varias URLs el segundo mandaba una dirección con comas
// adentro y el botón no abría nada.
import { env } from '../../env.ts';

/** Sitio público de la app, sin barra final ni direcciones locales. */
export const sitioApp = (): string => {
	const crudo = env.FRONTEND_URL ?? 'http://localhost:1420';
	const lista = crudo
		.split(',')
		.map((sitio: string) => sitio.trim().replace(/\/+$/, ''))
		.filter(Boolean);
	const abierto = lista.find((sitio: string) => !/\/\/(localhost|127\.0\.0\.1|\[?::1\]?)(:|$)/.test(sitio));
	return abierto ?? lista[0] ?? 'http://localhost:1420';
};

/** Enlace del correo: abre la app y confirma sola con el token. */
export const enlaceVerificacion = (token: string): string =>
	`${sitioApp()}/verificar?t=${encodeURIComponent(token)}`;
