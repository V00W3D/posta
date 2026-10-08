// TYPE: Contract
// ROLE: Vocabulario único de navegación de la app
// RESPONSIBILITY: Catálogo de destinos (key, ruta, icono, label, visiblePara) y activo por prefijo
// DEFINED: Destino, DESTINOS, destinosVisibles, destinoActivo

/**
 * Un destino de navegación. El `icono` es el nombre del icono Lucide que
 * dibuja el Shell (el catálogo no importa componentes: sigue testeable en node).
 */
export type Destino = {
	/** Clave estable: la usan la barra lateral, la barra inferior y el menú de cuenta. */
	key: 'feed' | 'guardados' | 'mensajes' | 'memoria' | 'grupos' | 'ajustes' | 'admin';
	/** Ruta base del destino. */
	ruta: string;
	/** Nombre del icono Lucide (p. ej. 'Map', 'Newspaper'). */
	icono: string;
	/** Etiqueta visible (11 px bajo el icono en la barra lateral). */
	label: string;
	/** Quién puede verlo: visitante, usuario logueado o solo admin. */
	visiblePara: 'visitante' | 'usuario' | 'admin';
	/** Prefijos que marcan este destino como activo (además de la ruta base). */
	prefijos: readonly string[];
}

/**
 * Catálogo único: ningún enlace de barra lateral, barra inferior o menú
 * de cuenta vive fuera de acá. Orden de la barra: Feed · Guardados ·
 * Mensajes · Perfil; Admin al final si corresponde.
 */
/** Símbolo exportado `DESTINOS`. */
export const DESTINOS: readonly Destino[] = [
	{ key: 'feed', ruta: '/feed', icono: 'Newspaper', label: 'Feed', visiblePara: 'visitante', prefijos: ['/feed', '/postas'] },
	{ key: 'guardados', ruta: '/guardados', icono: 'Bookmark', label: 'Guardados', visiblePara: 'usuario', prefijos: ['/guardados'] },
	{ key: 'mensajes', ruta: '/mensajes', icono: 'MessagesSquare', label: 'Mensajes', visiblePara: 'usuario', prefijos: ['/mensajes'] },
	{ key: 'memoria', ruta: '/memoria', icono: 'Brain', label: 'Memoria', visiblePara: 'usuario', prefijos: ['/memoria'] },
	{ key: 'grupos', ruta: '/grupos', icono: 'Users', label: 'Grupos', visiblePara: 'usuario', prefijos: ['/grupos', '/grupo'] },
	{ key: 'ajustes', ruta: '/ajustes', icono: 'Settings', label: 'Ajustes', visiblePara: 'usuario', prefijos: ['/ajustes', '/cuenta', '/user'] },
	{ key: 'admin', ruta: '/admin', icono: 'ShieldCheck', label: 'Admin', visiblePara: 'admin', prefijos: ['/admin'] }
];

/** Contexto de sesión para decidir destinos visibles en la navegación. */
export type ContextoSesion = {
	autenticado: boolean;
	rol: string;
}

/**
 * Filtra el catálogo por sesión y rol: el visitante ve solo lo público
 * (`visiblePara: 'visitante'`), el usuario suma lo propio y el admin todo.
 */
export const destinosVisibles = (ctx: ContextoSesion): Destino[] => {
	return DESTINOS.filter((d) => {
		if (d.visiblePara === 'visitante') return true;
		if (!ctx.autenticado) return false;
		if (d.visiblePara === 'admin' && ctx.rol !== 'admin') return false;
		return true;
	});
}

/**
 * Clave del destino activo para una ruta: coincide por prefijo
 * (`/postas/…` marca Feed; `/user/yo` marca Ajustes). `null` si ninguno.
 */
export const destinoActivo = (ruta: string): Destino['key'] | null => {
	const limpio = ruta.split('?')[0].split('#')[0];
	for (const d of DESTINOS) {
		if (d.prefijos.some((p) => limpio === p || limpio.startsWith(p + '/'))) return d.key;
	}
	return null;
}
