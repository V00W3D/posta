// TYPE: Functional
// ROLE: Detección de juntadas en texto (pura, sin IO).
// RESPONSIBILITY: Extraer fecha/lugar de un mensaje.
// MAIN OPERATION: readMessage.

/** Detección de juntada (fecha/lugar extraídos). */
export type Detection = {
	type: string;
	resumen: string;
	accion: string;
}

const stripAccents = (s: string): string => {
	return s
		.toLowerCase()
		.replace(/[áàäâ]/g, 'a')
		.replace(/[éèëê]/g, 'e')
		.replace(/[íìïî]/g, 'i')
		.replace(/[óòöô]/g, 'o')
		.replace(/[úùüû]/g, 'u')
		.replace(/ñ/g, 'n');
}

const tiene = (norm: string, keys: string[]): boolean => keys.some((k) => norm.includes(k));

const extractAfter = (norm: string, keys: string[]): string | null => {
	for (const k of keys) {
		const pos = norm.indexOf(k);
		if (pos >= 0) {
			const resto = norm
				.slice(pos + k.length)
				.trim()
				.replace(/^[:\- ]+/, '')
				.trim();
			if (resto) return resto.slice(0, 80).trim();
		}
	}
	return null;
}

const hasTime = (norm: string): boolean =>
	/\d{1,2}:\d{2}/.test(norm) ||
	/\b\d{1,2}\s?hs?\b/.test(norm) ||
	tiene(norm, ['a las ']);

const hasDay = (norm: string): boolean =>
	tiene(norm, ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'manana', 'pasado manana', 'hoy']);

const hasPlace = (norm: string): boolean =>
	tiene(norm, ['plaza', 'parque', 'esquina', 'estacion', 'shopping', 'bar ', 'cafe', 'local', 'puerta', 'entrada', 'salida', 'casa', 'laburo', 'trabajo', 'facultad', 'escuela', 'colegio', 'club', 'cancha', 'iglesia', 'plazoleta', 'avenida', 'av ', 'calle ']);

/** Lee un mensaje y propone detecciones (vacío si no ve nada). */
export const readMessage = (cuerpo: string): Detection[] => {
	const norm = stripAccents(cuerpo);
	const out: Detection[] = [];
	if (tiene(norm, ['no puedo', 'cancelo', 'cancela', 'no voy', 'no va a poder', 'se suspende'])) {
		out.push({
			type: 'cancelacion',
			resumen: 'la otra persona avisa que no puede',
			accion: 'registrar_cancelacion'
		});
	}
	if (
		tiene(norm, [
			'nos vemos',
			'manana',
			'hora',
			'lugar',
			'en punto',
			'a las',
			'paso a buscar',
			'te espero'
		]) ||
		(hasTime(norm) && (hasDay(norm) || hasPlace(norm)))
	) {
		const detalle = extractAfter(norm, ['nos vemos en ', 'nos vemos ', 'en ', 'a las ']);
		out.push({
			type: 'acuerdo',
			resumen: detalle ? `acuerdo: ${detalle}` : 'acuerdo de encuentro',
			accion: 'fijar_encuentro'
		});
	}
	if (
		tiene(norm, [
			'gracias',
			'me llego',
			'entregado',
			'listo',
			'recibido',
			'ya lo tengo',
			'todo bien'
		])
	) {
		out.push({
			type: 'entrega',
			resumen: 'la otra persona confirma la entrega',
			accion: 'proponer_cierre'
		});
	}
	return out;
}
