// TYPE: Functional
// ROLE: Zonas y verificación geográfica (point-in-polygon sin PostGIS).
// RESPONSIBILITY: Listar zonas y verificar puntos contra polígonos, sin nada de HTTP.
// MAIN OPERATION: listarZonas y verificarZona — catálogo y dentro/fuera con zona (contiene/decidirZona puras).

// PENDIENTE POST-05 (decisión del dueño): pasar a PostGIS si el catálogo de
// zonas crece; hoy es ray-casting en memoria sin excepción ante polígono malformado.
import { asc, isNotNull, sql } from 'drizzle-orm';
import { orm } from '../../../config/pgsql.ts';
import { zones } from '../../../schema.ts';

export type Boundary = Array<[number, number]>;

/** Ray-casting: true si el punto cae dentro del anillo. Malformado = false, sin excepciones. */
export function contiene(boundary: unknown, lat: number, lng: number): boolean {
	if (!Array.isArray(boundary)) return false;
	const anillo: Array<[number, number]> = [];
	for (const p of boundary) {
		if (!Array.isArray(p) || p.length < 2 || typeof p[0] !== 'number' || typeof p[1] !== 'number')
			continue;
		anillo.push([p[0], p[1]]);
	}
	if (anillo.length < 3) return false;
	let dentro = false;
	let j = anillo.length - 1;
	for (let i = 0; i < anillo.length; i++) {
		const [yi, xi] = anillo[i]!;
		const [yj, xj] = anillo[j]!;
		if (yi > lat !== yj > lat && lng < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) dentro = !dentro;
		j = i;
	}
	return dentro;
}

/** Regla del alta: zona escrita se respeta; si no, se auto-resuelve por punto. */
export function decidirZona(
	declarada: string | null | undefined,
	lat: number | null | undefined,
	lng: number | null | undefined,
	boundaries: Array<{ name: string; boundary: unknown }>
): string | null {
	if (declarada) return declarada;
	if (lat == null || lng == null) return null;
	return boundaries.find((b) => contiene(b.boundary, lat, lng))?.name ?? null;
}

export async function listarZonas(): Promise<Record<string, unknown>[]> {
	return orm()
		.select({ code: zones.code, name: zones.name, country: zones.country })
		.from(zones)
		.orderBy(asc(zones.code));
}

export interface ZonaVerificada {
	dentro: boolean;
	zona: string | null;
	code: string | null;
	country: string | null;
}

// Verifica un punto contra los polígonos publicados.
export async function verificarZona(lat: number, lng: number): Promise<ZonaVerificada> {
	const bounds = await orm()
		.select({
			name: zones.name,
			code: zones.code,
			country: zones.country,
			boundary: sql<string>`${zones.boundary}::TEXT`.as('boundary')
		})
		.from(zones)
		.where(isNotNull(zones.boundary));
	for (const b of bounds) {
		let poly: unknown = null;
		try {
			poly = JSON.parse(b.boundary);
			// La semilla guardó el anillo con doble codificación (string dentro
			// de jsonb): si sale string, se parsea una vez más. Malformado = skip.
			if (typeof poly === 'string') poly = JSON.parse(poly);
		} catch {
			continue;
		}
		if (contiene(poly, lat, lng)) {
			return { dentro: true, zona: b.name, code: b.code, country: b.country };
		}
	}
	return { dentro: false, zona: null, code: null, country: null };
}
