// TYPE: Contract
// ROLE: Vocabulario único de navegación de la app
// RESPONSIBILITY: Catálogo de destinos (clave, ruta, icono, etiqueta, visiblePara) y activo por prefijo
// DEFINED: Destino, DESTINOS, destinosVisibles, destinoActivo

/**
 * Un destino de navegación. El `icono` es el nombre del icono Lucide que
 * dibuja el Shell (el catálogo no importa componentes: sigue testeable en node).
 */
export type Destino = {
	/** Clave estable: la usan la barra lateral, la barra inferior y el menú de cuenta. */
	clave: 'mapa' | 'feed' | 'guardados' | 'mensajes' | 'perfil' | 'admin';
	/** Ruta base del destino. */
	ruta: string;
	/** Nombre del icono Lucide (p. ej. 'Map', 'Newspaper'). */
	icono: string;
	/** Etiqueta visible (11 px bajo el icono en la barra lateral). */
	etiqueta: string;
	/** Quién puede verlo: visitante, usuario logueado o solo admin. */
	visiblePara: 'visitante' | 'usuario' | 'admin';
	/** Prefijos que marcan este destino como activo (además de la ruta base). */
	prefijos: readonly string[];
}

/**
 * Catálogo único: ningún enlace de barra lateral, barra inferior o menú
 * de cuenta vive fuera de acá. Orden de la barra: Mapa · Feed · Guardados ·
 * Mensajes · Perfil; Admin al final si corresponde.
 */
/** Símbolo exportado `DESTINOS`. */
export const DESTINOS: readonly Destino[] = [
	{ clave: 'mapa', ruta: '/mapa', icono: 'Map', etiqueta: 'Mapa', visiblePara: 'visitante', prefijos: ['/mapa'] },
	{ clave: 'feed', ruta: '/feed', icono: 'Newspaper', etiqueta: 'Feed', visiblePara: 'visitante', prefijos: ['/feed', '/postas'] },
	{ clave: 'guardados', ruta: '/guardados', icono: 'Bookmark', etiqueta: 'Guardados', visiblePara: 'usuario', prefijos: ['/guardados'] },
	{ clave: 'mensajes', ruta: '/mensajes', icono: 'MessagesSquare', etiqueta: 'Mensajes', visiblePara: 'usuario', prefijos: ['/mensajes'] },
	{ clave: 'perfil', ruta: '/cuenta', icono: 'CircleUserRound', etiqueta: 'Perfil', visiblePara: 'usuario', prefijos: ['/cuenta', '/user', '/ajustes'] },
	{ clave: 'admin', ruta: '/admin', icono: 'ShieldCheck', etiqueta: 'Admin', visiblePara: 'admin', prefijos: ['/admin'] }
];

/** @deprecated Usar `Destino['clave']`. Se conserva por compatibilidad con tests previos. */
export type DestinoId = Destino['clave'] | 'notificaciones';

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
 * (`/postas/…` marca Feed; `/user/yo` marca Perfil). `null` si ninguno.
 */
export const destinoActivo = (ruta: string): Destino['clave'] | null => {
	const limpio = ruta.split('?')[0].split('#')[0];
	for (const d of DESTINOS) {
		if (d.prefijos.some((p) => limpio === p || limpio.startsWith(p + '/'))) return d.clave;
	}
	return null;
}
