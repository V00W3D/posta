// TYPE: Functional
// ROLE: Lógica pura de la pantalla /login (redirect y errores).
// RESPONSIBILITY: Destino interno seguro y mensaje genérico de login.
// MAIN OPERATION: destinoSeguro + mensajeErrorLogin.

/** Destino tras login: solo ruta interna (/x, sin //); si no, /mapa. */
export const destinoSeguro = (redirect: string | null): string => {
	if (redirect !== null && redirect.startsWith('/') && !redirect.startsWith('//')) return redirect;
	return '/mapa';
}

/** Mensaje genérico de login: 401 no revela qué falló; 429 pide esperar. */
export const mensajeErrorLogin = (status: number | undefined): string => {
	if (status === 429) return 'Demasiados intentos, esperá e intentá de nuevo.';
	if (status === 0) return caida('conectar con el servidor, probá de nuevo.');
	return 'Usuario o contraseña incorrectos.';
}
import { caida } from '$lib/voz/messages';
