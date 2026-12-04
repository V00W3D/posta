import { redirect } from '@sveltejs/kit';

// La página de sesiones se fue: vive dentro de Ajustes › Seguridad, que ya
// muestra cada dispositivo con sus datos. Esta ruta queda sólo para que un
// enlace viejo (o el redirect del login) no termine en un 404.
export const load = (): never => {
	throw redirect(307, '/ajustes/seguridad');
};
