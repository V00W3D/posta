// TYPE: Functional
// ROLE: Borrador local del editor de postas (UI-09).
// RESPONSIBILITY: Guardar, leer y limpiar el snapshot del formulario en localStorage.
// MAIN OPERATION: guardarBorrador, leerBorrador, limpiarBorrador, haceCuanto.

/** Snapshot mínimo del formulario para sobrevivir a un cierre accidental. */
export type BorradorPosta = {
	categoria: string;
	propiedades: string[];
	titulo: string;
	cuerpo: string;
	etiqueta: string;
	fotos: string[];
	groupSlug: string;
	guardadoEn: number;
}

/** Clave del borrador de alta (el de edición vive bajo `posta-borrador-editar:<id>`). */
export const keyBorrador = (modo: 'crear' | 'editar', id?: string): string => {
	return modo === 'editar' && id ? `posta-borrador-editar:${id}` : 'posta-borrador-nueva';
}

/**
 * Guarda el borrador solo con campos de texto (sin lat/lng ni estilo).
 * @param key - Clave del borrador (alta o edición).
 * @param b - Snapshot del formulario sin fecha.
 * @returns Snapshot guardado con fecha.
 */
/** Símbolo exportado `guardarBorrador`. */
export const guardarBorrador = (key: string, b: Omit<BorradorPosta, 'guardadoEn'>): BorradorPosta => {
	const snap: BorradorPosta = { ...b, guardadoEn: Date.now() };
	try {
		localStorage.setItem(key, JSON.stringify(snap));
	} catch {
		// Sin almacenamiento (privado, lleno): el borrador se pierde en silencio.
	}
	return snap;
}

/** Lee el snapshot o null si no hay o está corrupto (y lo limpia). */
export const leerBorrador = (key: string): BorradorPosta | null => {
	let raw: string | null = null;
	try {
		raw = localStorage.getItem(key);
	} catch {
		return null;
	}
	if (!raw) return null;
	try {
		const o = JSON.parse(raw) as Partial<BorradorPosta>;
		if (typeof o.titulo !== 'string') return null;
		return {
			categoria: typeof o.categoria === 'string' ? o.categoria : '',
			propiedades: Array.isArray(o.propiedades) ? (o.propiedades as unknown[]).filter((p): p is string => typeof p === 'string') : [],
			titulo: o.titulo,
			cuerpo: typeof o.cuerpo === 'string' ? o.cuerpo : '',
			etiqueta: typeof o.etiqueta === 'string' ? o.etiqueta : '',
			fotos: Array.isArray(o.fotos) ? (o.fotos as unknown[]).filter((u): u is string => typeof u === 'string') : (typeof (o as { foto?: unknown }).foto === 'string' && (o as { foto?: unknown }).foto ? [(o as { foto?: string }).foto as string] : []),
			groupSlug: typeof o.groupSlug === 'string' ? o.groupSlug : '',
			guardadoEn: typeof o.guardadoEn === 'number' ? o.guardadoEn : 0
		};
	} catch {
		try {
			localStorage.removeItem(key);
		} catch {
			// Sin almacenamiento: nada que limpiar.
		}
		return null;
	}
}

/** Borra el snapshot (tras publicar o descartar). */
export const limpiarBorrador = (key: string): void => {
	try {
		localStorage.removeItem(key);
	} catch {
		// Sin almacenamiento: nada que limpiar.
	}
}

/** "hace 5 s" para la etiqueta AD del editor; puro y testeable. */
export const haceCuanto = (guardadoEn: number, ahora: number = Date.now()): string => {
	const s = Math.max(0, Math.round((ahora - guardadoEn) / 1000));
	if (s < 5) return 'ahora mismo';
	if (s < 60) return `hace ${s} s`;
	const m = Math.floor(s / 60);
	if (m < 60) return `hace ${m} min`;
	const h = Math.floor(m / 60);
	return `hace ${h} h`;
}
