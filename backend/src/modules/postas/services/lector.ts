// TYPE: Functional
// ROLE: Lector IA por reglas (solo propone, nunca ejecuta).
// RESPONSIBILITY: Detectar acuerdo/entrega/cancelación en el chat sin DB ni HTTP.
// MAIN OPERATION: leerMensaje — propone detecciones (vacío si no ve nada).

export interface Deteccion {
	tipo: string;
	resumen: string;
	accion: string;
}

function sinTildes(s: string): string {
	return s
		.toLowerCase()
		.replace(/[áàäâ]/g, 'a')
		.replace(/[éèëê]/g, 'e')
		.replace(/[íìïî]/g, 'i')
		.replace(/[óòöô]/g, 'o')
		.replace(/[úùüû]/g, 'u')
		.replace(/ñ/g, 'n');
}

const tiene = (norm: string, claves: string[]): boolean => claves.some((k) => norm.includes(k));

function extraerDetras(norm: string, claves: string[]): string | null {
	for (const k of claves) {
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

const tieneHora = (norm: string): boolean =>
	/\d{1,2}:\d{2}/.test(norm) ||
	/\b\d{1,2}\s?hs?\b/.test(norm) ||
	tiene(norm, ['a las ']);

const tieneDia = (norm: string): boolean =>
	tiene(norm, ['lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado', 'domingo', 'manana', 'pasado manana', 'hoy']);

const tieneLugar = (norm: string): boolean =>
	tiene(norm, ['plaza', 'parque', 'esquina', 'estacion', 'shopping', 'bar ', 'cafe', 'local', 'puerta', 'entrada', 'salida', 'casa', 'laburo', 'trabajo', 'facultad', 'escuela', 'colegio', 'club', 'cancha', 'iglesia', 'plazoleta', 'avenida', 'av ', 'calle ']);

/** Lee un mensaje y propone detecciones (vacío si no ve nada). */
export function leerMensaje(cuerpo: string): Deteccion[] {
	const norm = sinTildes(cuerpo);
	const out: Deteccion[] = [];
	if (tiene(norm, ['no puedo', 'cancelo', 'cancela', 'no voy', 'no va a poder', 'se suspende'])) {
		out.push({
			tipo: 'cancelacion',
			resumen: 'el vecino avisa que no puede',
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
		(tieneHora(norm) && (tieneDia(norm) || tieneLugar(norm)))
	) {
		const detalle = extraerDetras(norm, ['nos vemos en ', 'nos vemos ', 'en ', 'a las ']);
		out.push({
			tipo: 'acuerdo',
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
			tipo: 'entrega',
			resumen: 'el vecino confirma la entrega',
			accion: 'proponer_cierre'
		});
	}
	return out;
}
