// TYPE: Functional
// ROLE: Seccionado de documentos legales para índice e impresión.
// RESPONSIBILITY: Partir el cuerpo plano en intro y secciones numeradas con anclas.
// MAIN OPERATION: seccionarLegal — cuerpo → { intro, secciones }.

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
