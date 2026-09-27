// TYPE: Functional
// ROLE: Zonas y verificación geográfica espejo de services/zona.rs (point-in-polygon sin PostGIS).
// RESPONSIBILITY: Listar zonas y verificar puntos contra polígonos, sin nada de HTTP.
// MAIN OPERATION: listarZonas y verificarZona — catálogo y dentro/fuera con zona.

import { query } from "../../../utils/db.ts";
import { contiene } from "./_compartido.ts";

export async function listarZonas(): Promise<Record<string, unknown>[]> {
  return query(`SELECT code, name, country FROM zones ORDER BY code`, []);
}

export interface ZonaVerificada {
  dentro: boolean;
  zona: string | null;
  code: string | null;
  country: string | null;
}

// Verifica un punto contra los polígonos publicados.
export async function verificarZona(lat: number, lng: number): Promise<ZonaVerificada> {
  const bounds = await query<{ name: string; code: string; country: string; boundary: string }>(
    `SELECT name, code, country, boundary::TEXT AS boundary FROM zones WHERE boundary IS NOT NULL`, [],
  );
  for (const b of bounds) {
    let poly: unknown = null;
    try {
      poly = JSON.parse(b.boundary);
    } catch {
      continue;
    }
    if (contiene(poly, lat, lng)) {
      return { dentro: true, zona: b.name, code: b.code, country: b.country };
    }
  }
  return { dentro: false, zona: null, code: null, country: null };
}
