// TYPE: Functional
// ROLE: Lista única de destinos de navegación de la app
// RESPONSIBILITY: Definir destinos y filtrarlos por sesión y rol
// MAIN OPERATION: destinosVisibles(ctx) devuelve los destinos permitidos

/** Un destino de la barra de navegación. */
export interface Destino {
	id: 'mapa' | 'feed' | 'notificaciones' | 'mensajes' | 'guardados' | 'perfil' | 'admin';
	ruta: string;
	etiqueta: string;
	/** Solo visible con sesión. */
	requiereSesion: boolean;
	/** Si se indica, solo visible para ese rol. */
	requiereRol?: string;
}

/** Catálogo único: ningún enlace de la barra vive fuera de acá. */
export const DESTINOS: readonly Destino[] = [
	{ id: 'mapa', ruta: '/mapa', etiqueta: 'Mapa', requiereSesion: false },
	{ id: 'feed', ruta: '/feed', etiqueta: 'Feed', requiereSesion: false },
	{ id: 'notificaciones', ruta: '/notificaciones', etiqueta: 'Notificaciones', requiereSesion: true },
	{ id: 'mensajes', ruta: '/mensajes', etiqueta: 'Mensajes', requiereSesion: true },
	{ id: 'guardados', ruta: '/guardados', etiqueta: 'Guardados', requiereSesion: true },
	{ id: 'perfil', ruta: '/cuenta', etiqueta: 'Mi perfil', requiereSesion: true },
	{ id: 'admin', ruta: '/admin', etiqueta: 'Admin', requiereSesion: true, requiereRol: 'admin' }
];

export interface ContextoSesion {
	autenticado: boolean;
	rol: string;
}

/** Filtra el catálogo por sesión y rol; visitante ve solo lo público. */
export function destinosVisibles(ctx: ContextoSesion): Destino[] {
	return DESTINOS.filter((d) => {
		if (d.requiereSesion && !ctx.autenticado) return false;
		if (d.requiereRol && ctx.rol !== d.requiereRol) return false;
		return true;
	});
}
