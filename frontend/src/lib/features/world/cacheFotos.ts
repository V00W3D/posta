// TYPE: Functional
// ROLE: Caché de fotos de perfil con tope y sin reintento en bucle.
// RESPONSIBILITY: Solo decidir estado de cada foto (lista, pendiente, fallida).
// MAIN OPERATION: registrarFallo + tope LRU por inserción.

const TOPE = 200;

/** Propósito: caché testeable sin DOM: fallidas no se reintentan, con tope LRU. Qué falla si: crece sin límite o reintenta en bucle. Efecto: true = se puede pedir. */
export class EstadoFotos {
	private fallidas = new Set<string>();
	private conocidas = new Map<string, string>();

	puedePedir(username: string): boolean {
		return !this.fallidas.has(username);
	}

	/** Registra URL vista; devuelve false si cambió o está fallida (hay que recargar). */
	ver(username: string, url: string | null | undefined): boolean {
		if (!url || this.fallidas.has(username)) return false;
		const previa = this.conocidas.get(username);
		if (previa === url) return true;
		this.conocidas.set(username, url);
		while (this.conocidas.size > TOPE) {
			const primera = this.conocidas.keys().next().value;
			if (primera === undefined) break;
			this.conocidas.delete(primera);
		}
		return false;
	}

	registrarFallo(username: string): void {
		this.fallidas.add(username);
	}

	cantidad(): number {
		return this.conocidas.size;
	}
}
