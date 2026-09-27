// TYPE: Functional
// ROLE: Contadores de intentos de auth (login, verify, recovery): ventana y cupo.
// RESPONSIBILITY: Anotar fallos/pedidos por clave con ventana y devolver espera al agotar.
// MAIN OPERATION: anotar aplica la ventana de 15 min y 5 intentos (fail-open si el lock falla).
// Vive en auth porque solo auth lo usa: no es un rate-limit genérico compartido.

// Ventana y cupo únicos (espejo del Rust: 5 fallos/pedidos cada 15 min).
export const VENTANA_SEGS = 15 * 60;
export const MAX_INTENTOS = 5;

const mapas = new Map<string, Map<string, { n: number; inicio: number }>>();

function mapa(nombre: string): Map<string, { n: number; inicio: number }> {
  let m = mapas.get(nombre);
  if (!m) {
    m = new Map();
    mapas.set(nombre, m);
  }
  return m;
}

// Anota un evento para la clave; al agotar el cupo devuelve los segundos de espera.
// Las entradas vencidas se purgan en cada pasada para acotar el mapa.
export function anotar(nombre: string, clave: string, ahoraMs = Date.now()): number | null {
  const m = mapa(nombre);
  const ventanaMs = VENTANA_SECS(nombre) * 1000;
  for (const [k, v] of m) {
    if (ahoraMs - v.inicio >= ventanaMs) m.delete(k);
  }
  const e = m.get(clave);
  if (!e) {
    m.set(clave, { n: 1, inicio: ahoraMs });
    return null;
  }
  e.n += 1;
  if (e.n >= MAX_INTENTOS) {
    return Math.max(1, Math.ceil((ventanaMs - (ahoraMs - e.inicio)) / 1000));
  }
  return null;
}

/** Limpia el cupo de la clave (el acierto perdona los fallos previos). */
export function limpiar(nombre: string, clave: string): void {
  mapa(nombre)?.delete(clave);
}

/** Ventana por contador (hoy todas 15 min; una sola función por si alguna diverge). */
function VENTANA_SECS(_nombre: string): number {
  return VENTANA_SEGS;
}

/** Solo para tests: vacía todos los contadores. */
export function _resetRateLimits(): void {
  mapas.clear();
}
