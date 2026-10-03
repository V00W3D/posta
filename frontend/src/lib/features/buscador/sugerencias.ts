/**
 * @module sugerencias
 * @description Sugerencias del buscador del header (DIS-25): tipos del
 * `GET /mapa/sugerencias?q=`, recorte a 4 por grupo, navegación por teclado
 * y URL de aplicación. Lógica pura testeable; el fetch vive acá pero sin
 * estado de componente.
 */
import { http } from '$lib/core/http';

/** Símbolo exportado `SugerenciaAtributo`. */
export type SugerenciaAtributo = {
	clave: string;
	valor: string;
}

/** Símbolo exportado `SugerenciaCuenta`. */
export type SugerenciaCuenta = {
	username: string;
	nombre: string | null;
	foto_url: string | null;
	tipo: string | null;
}

/** Símbolo exportado `SugerenciaPostQ`. */
export type SugerenciaPostQ = {
	id: string;
	titulo: string;
	categoria: string | null;
}

/** Símbolo exportado `SugerenciasQ`. */
export type SugerenciasQ = {
	atributos: SugerenciaAtributo[];
	cuentas: SugerenciaCuenta[];
	posts: SugerenciaPostQ[];
}

/** Símbolo exportado `ItemSugerencia`. */
export type ItemSugerencia = {
	grupo: 'atributo' | 'cuenta' | 'posta';
	indice: number;
}

/** Respuesta cruda: con ?q= objeto de 3 grupos; sin q legado (array). */
type Crudo = unknown;

/** Propósito: normalizar la respuesta del endpoint a 3 grupos de hasta 4 filas. */
// Qué falla si: el backend manda basura. Efecto: grupos vacíos.
export const normalizarSugerencias = (crudo: Crudo): SugerenciasQ => {
	const vacio: SugerenciasQ = { atributos: [], cuentas: [], posts: [] };
	if (!crudo || Array.isArray(crudo)) return vacio;
	const g = crudo as Record<string, unknown>;
	const toma = (v: unknown): unknown[] => (Array.isArray(v) ? v.slice(0, 4) : []);
	const atributos = toma(g['atributos'])
		.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
		.filter((x) => typeof x['valor'] === 'string')
		.map((x) => ({
			clave: typeof x['clave'] === 'string' ? (x['clave'] as string) : '',
			valor: x['valor'] as string
		}));
	const cuentas = toma(g['cuentas'])
		.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
		.filter((x) => typeof x['username'] === 'string')
		.map((x) => ({
			username: x['username'] as string,
			nombre: typeof x['nombre'] === 'string' ? (x['nombre'] as string) : null,
			foto_url: typeof x['foto_url'] === 'string' ? (x['foto_url'] as string) : null,
			tipo: typeof x['tipo'] === 'string' ? (x['tipo'] as string) : null
		}));
	const posts = toma(g['postas'])
		.filter((x): x is Record<string, unknown> => !!x && typeof x === 'object')
		.filter((x) => typeof x['titulo'] === 'string')
		.map((x, i) => ({
			id: typeof x['id'] === 'string' ? (x['id'] as string) : `sug-${i}`,
			titulo: x['titulo'] as string,
			categoria: typeof x['categoria'] === 'string' ? (x['categoria'] as string) : null
		}));
	return { atributos, cuentas, posts };
}

/** Propósito: aplanar los 3 grupos en orden Atributos → Cuentas → Postas. */
// Qué falla si: no hay nada. Efecto: lista vacía (el panel no se abre).
export const aplanarSugerencias = (s: SugerenciasQ): ItemSugerencia[] => {
	return [
		...s.atributos.map((_, indice) => ({ grupo: 'atributo' as const, indice })),
		...s.cuentas.map((_, indice) => ({ grupo: 'cuenta' as const, indice })),
		...s.posts.map((_, indice) => ({ grupo: 'posta' as const, indice }))
	];
}

/** Propósito: mover el índice activo con flechas, con vuelta circular. */
// Qué falla si: la lista está vacía. Efecto: 0.
export const moverActivo = (actual: number, delta: 1 | -1, total: number): number => {
	if (total <= 0) return 0;
	return (actual + delta + total) % total;
}

/** Propósito: URL al aplicar lo escrito o una sugerencia (siempre /mapa). */
// Qué falla si: el texto está vacío. Efecto: `/mapa` sin query.
export const urlAplicarSugerencia = (
	item: ItemSugerencia | null,
	s: SugerenciasQ,
	text: string
): string => {
	if (!item) {
		const q = text.trim();
		return q ? `/mapa?q=${encodeURIComponent(q)}` : '/mapa';
	}
	if (item.grupo === 'cuenta') {
		const c = s.cuentas[item.indice];
		return c ? `/mapa?q=${encodeURIComponent(c.username)}` : '/mapa';
	}
	if (item.grupo === 'posta') {
		const p = s.posts[item.indice];
		return p ? `/mapa?q=${encodeURIComponent(p.titulo)}` : '/mapa';
	}
	const a = s.atributos[item.indice];
	return a && a.valor ? `/mapa?q=${encodeURIComponent(a.valor)}` : '/mapa';
}

/** Propósito: pedir los 3 grupos al backend (debounce lo hace el componente). */
// Qué falla si: q vacío o red caída. Efecto: grupos vacíos, sin throw.
export const pedirSugerencias = async (q: string, signal?: AbortSignal): Promise<SugerenciasQ> => {
	const text = q.trim();
	if (!text) return { atributos: [], cuentas: [], posts: [] };
	try {
		const crudo = await http.get<Crudo>('/mapa/sugerencias', {
			query: { q: text.slice(0, 80) },
			sinExpulsar: true,
			signal
		});
		return normalizarSugerencias(crudo);
	} catch {
		return { atributos: [], cuentas: [], posts: [] };
	}
}
