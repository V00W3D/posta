// TYPE: Functional
// ROLE: Reglas puras de la pantalla de aceptación de términos (UI-40).
// RESPONSIBILITY: Decidir URL de aceptación y si una ruta exige términos vigentes.
// MAIN OPERATION: urlAceptacionTerminos y exigeTerminos (una decisión de bloqueo).

/** Rutas públicas que nunca exigen términos (legales, acceso, raíz). */
const PUBLICAS = new Set(['/', '/login', '/register', '/verify', '/account-recovery', '/terminos', '/privacidad', '/normas', '/carpeta']);

/** URL de la pantalla de aceptación con destino seguro de vuelta. */
export const urlAceptacionTerminos = (redirect: string | null): string => {
	const dest = redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/feed';
	return `/terminos?pendiente=1&redirect=${encodeURIComponent(dest)}`;
}

/** true si la ruta es protegida y sin términos vigentes hay que bloquearla. */
export const exigeTerminos = (ruta: string, terminosAceptados: boolean): boolean => {
	if (terminosAceptados) return false;
	const base = `/${ruta.split('?')[0].split('#')[0].split('/').filter(Boolean)[0] ?? ''}`;
	if (PUBLICAS.has(ruta.split('?')[0].split('#')[0]) || PUBLICAS.has(base)) return false;
	return true;
}
