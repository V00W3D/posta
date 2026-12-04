// TYPE: Functional
// ROLE: Legal docs content and sections.
// RESPONSIBILITY: Terms/privacy/rules texts and doc sections.
// DEFINES: ver marcadores por bloque.


// ── secciones.ts:  Seccionado de documentos legales para índice e impresión. ──
/** Símbolo exportado `SeccionLegal`. */
export type SeccionLegal = {
	id: string;
	titulo: string;
	texto: string;
}

/** Parte el cuerpo en intro (primera línea) y secciones "N. Título[: resto]". */
export const seccionarLegal = (cuerpo: string): { intro: string; secciones: SeccionLegal[] } => {
	const lineas = cuerpo
		.split('\n')
		.map((l) => l.trim())
		.filter(Boolean);
	if (lineas.length === 0) return { intro: '', secciones: [] };
	const [primera, ...resto] = lineas as [string, ...string[]];
	const secciones: SeccionLegal[] = [];
	for (const [i, linea] of resto.entries()) {
		const m = /^(\d+)\.\s*(.+)$/.exec(linea);
		if (!m) {
			if (secciones.length > 0) secciones[secciones.length - 1]!.texto += `\n${linea}`;
			continue;
		}
		const contenido = (m[2] ?? '').trim();
		const corte = contenido.indexOf(':');
		if (corte > 0) {
			secciones.push({
				id: `apartado-${i + 1}`,
				titulo: contenido.slice(0, corte).trim(),
				texto: contenido.slice(corte + 1).trim()
			});
			continue;
		}
		// Sin dos puntos: el texto va entero al cuerpo y el índice usa un recorte por palabra.
		const recorte = contenido.slice(0, 48);
		const borde = recorte.lastIndexOf(' ');
		const titulo = (borde > 20 ? recorte.slice(0, borde) : recorte).trim() + '…';
		secciones.push({ id: `apartado-${i + 1}`, titulo, texto: contenido });
	}
	return { intro: primera, secciones };
}

// ── terminos.ts:  Reglas puras de la pantalla de aceptación de términos (UI-40). ──
/** Rutas públicas que nunca exigen términos (legales, acceso, raíz). */
const PUBLICAS = new Set(['/', '/ingresar', '/crear-cuenta', '/verificar', '/recuperar', '/normas/terminos', '/normas/privacidad', '/normas/normas', '/carpeta']);

/** URL de la pantalla de aceptación con destino seguro de vuelta. */
export const urlAceptacionTerminos = (redirect: string | null): string => {
	const dest = redirect && redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/inicio';
	return `/normas/terminos?pendiente=1&redirect=${encodeURIComponent(dest)}`;
}

/** true si la ruta es protegida y sin términos vigentes hay que bloquearla. */
export const exigeTerminos = (ruta: string, terminosAceptados: boolean): boolean => {
	if (terminosAceptados) return false;
	const base = `/${ruta.split('?')[0].split('#')[0].split('/').filter(Boolean)[0] ?? ''}`;
	if (PUBLICAS.has(ruta.split('?')[0].split('#')[0]) || PUBLICAS.has(base)) return false;
	return true;
}
