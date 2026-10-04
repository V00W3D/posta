// TYPE: Functional
// ROLE: Lógica pura de la pantalla /login (redirect).
// RESPONSIBILITY: Destino interno seguro.
// MAIN OPERATION: destinoSeguro.

/** Destino tras login: solo ruta interna (/x, sin //); si no, /mapa. */
export const destinoSeguro = (redirect: string | null): string => {
	if (redirect !== null && redirect.startsWith('/') && !redirect.startsWith('//')) return redirect;
	return '/mapa';
}
