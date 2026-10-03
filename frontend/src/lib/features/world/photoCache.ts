// TYPE: Functional
// ROLE: Caché de fotos de perfil con tope y sin reintento en bucle.
// RESPONSIBILITY: Solo decidir estado de cada foto (lista, pendiente, fallida).
// MAIN OPERATION: registrarFallo + tope LRU por inserción.

const TOPE = 200;

/** Propósito: caché testeable sin DOM: fallidas no se reintentan, con tope LRU. Qué falla si: crece sin límite o reintenta en bucle. Efecto: true = se puede pedir. */
export type EstadoFotos = {
	puedePedir: (username: string) => boolean;
	/** Registra URL vista; devuelve false si cambió o está fallida (hay que recargar). */
	ver: (username: string, url: string | null | undefined) => boolean;
	registrarFallo: (username: string) => void;
	cantidad: () => number;
};

/**
 * Crea el estado de caché de fotos (fallidas no se reintentan, tope LRU de 200).
 * @returns Estado de fotos con puedePedir/ver/registrarFallo/cantidad.
 */
export const crearEstadoFotos = (): EstadoFotos => {
	const fallidas = new Set<string>();
	const conocidas = new Map<string, string>();

	const puedePedir = (username: string): boolean => !fallidas.has(username);

	/** Registra URL vista; devuelve false si cambió o está fallida (hay que recargar). */
	const ver = (username: string, url: string | null | undefined): boolean => {
		if (!url || fallidas.has(username)) return false;
		const previa = conocidas.get(username);
		if (previa === url) return true;
		conocidas.set(username, url);
		while (conocidas.size > TOPE) {
			const primera = conocidas.keys().next().value;
			if (primera === undefined) break;
			conocidas.delete(primera);
		}
		return false;
	};

	const registrarFallo = (username: string): void => {
		fallidas.add(username);
	};

	const cantidad = (): number => conocidas.size;

	return { puedePedir, ver, registrarFallo, cantidad };
};
