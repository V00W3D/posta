// TYPE: Functional
// ROLE: Lógica pura del dominio postas: lector IA por reglas, zona point-in-polygon, estilo e idempotencia.
// RESPONSIBILITY: Exponer funciones deterministas sin DB (testeables sin base).
// MAIN OPERATION: leer/extraer (lector), contiene/decidirZona, normalizarEstilo, claveIdempotente.

import { AppError } from "../../../utils/error.ts";

// --- Lector: detecta acuerdo/entrega/cancelación en el chat (solo propone, nunca ejecuta) ---
export interface Deteccion {
  tipo: string;
  resumen: string;
  accion: string;
}

function sinTildes(s: string): string {
  return s.toLowerCase().replace(/[áàäâ]/g, "a").replace(/[éèëê]/g, "e")
    .replace(/[íìïî]/g, "i").replace(/[óòöô]/g, "o").replace(/[úùüû]/g, "u")
    .replace(/ñ/g, "n");
}

const tiene = (norm: string, claves: string[]): boolean => claves.some((k) => norm.includes(k));

function extraerDetras(norm: string, claves: string[]): string | null {
  for (const k of claves) {
    const pos = norm.indexOf(k);
    if (pos >= 0) {
      const resto = norm.slice(pos + k.length).trim().replace(/^[:\- ]+/, "").trim();
      if (resto) return resto.slice(0, 80).trim();
    }
  }
  return null;
}

/** Lee un mensaje y propone detecciones (vacío si no ve nada). */
export function leerMensaje(cuerpo: string): Deteccion[] {
  const norm = sinTildes(cuerpo);
  const out: Deteccion[] = [];
  if (tiene(norm, ["no puedo", "cancelo", "cancela", "no voy", "no va a poder", "se suspende"])) {
    out.push({ tipo: "cancelacion", resumen: "el vecino avisa que no puede", accion: "registrar_cancelacion" });
  }
  if (tiene(norm, ["nos vemos", "manana", "hora", "lugar", "en punto", "a las", "paso a buscar", "te espero"])) {
    const detalle = extraerDetras(norm, ["nos vemos en ", "nos vemos ", "en ", "a las "]);
    out.push({ tipo: "acuerdo", resumen: detalle ? `acuerdo: ${detalle}` : "acuerdo de encuentro", accion: "fijar_encuentro" });
  }
  if (tiene(norm, ["gracias", "me llego", "entregado", "listo", "recibido", "ya lo tengo", "todo bien"])) {
    out.push({ tipo: "entrega", resumen: "el vecino confirma la entrega", accion: "proponer_cierre" });
  }
  return out;
}

// --- Zona: point-in-polygon sobre [[lat,lng],...] (sin PostGIS) ---
export type Boundary = Array<[number, number]>;

/** Ray-casting: true si el punto cae dentro del anillo. Malformado = false, sin excepciones. */
export function contiene(boundary: unknown, lat: number, lng: number): boolean {
  if (!Array.isArray(boundary)) return false;
  const anillo: Array<[number, number]> = [];
  for (const p of boundary) {
    if (!Array.isArray(p) || p.length < 2 || typeof p[0] !== "number" || typeof p[1] !== "number") continue;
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
  boundaries: Array<{ name: string; boundary: unknown }>,
): string | null {
  if (declarada) return declarada;
  if (lat == null || lng == null) return null;
  return boundaries.find((b) => contiene(b.boundary, lat, lng))?.name ?? null;
}

// --- Estilo: normaliza el papelito con defaults; fuera de lista es 400 ---
const ESTILO_DEF = { borde: "recto", intensidad: 1, textura: "papel", fuente: "texto", tinta: "auto" };

export function normalizarEstilo(v: unknown): Record<string, unknown> {
  const mala = (c: string): AppError => AppError.validation(`estilo.${c} inválido`);
  const o = (v !== null && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const get = (k: string): string | undefined => (typeof o[k] === "string" ? (o[k] as string) : undefined);
  const borde = get("borde") ?? "recto";
  if (!["recto", "spikes", "waves", "torn"].includes(borde)) throw mala("borde: vale recto, spikes, waves o torn");
  const intensidad = typeof o["intensidad"] === "number" ? (o["intensidad"] as number) : 1;
  if (![1, 2, 3].includes(intensidad)) throw mala("intensidad: vale 1, 2 o 3");
  const textura = get("textura") ?? "papel";
  if (!["papel", "kraft", "cuadriculado"].includes(textura)) throw mala("textura: vale papel, kraft o cuadriculado");
  const fuente = get("fuente") ?? "texto";
  if (!["display", "texto", "mono"].includes(fuente)) throw mala("fuente: vale display, texto o mono");
  const tinta = get("tinta") ?? "auto";
  if (!["auto", "marfil", "arena", "celeste", "menta", "rosa", "lila"].includes(tinta)) {
    throw mala("tinta: vale auto, marfil, arena, celeste, menta, rosa o lila");
  }
  return { borde, intensidad, textura, fuente, tinta };
}

export function estiloDefault(): Record<string, unknown> {
  return { ...ESTILO_DEF };
}

// --- Idempotencia del alta: (usuario,key uuid v4) → (201+body+Location) en memoria 24h ---
const IDEM_TTL_MS = 24 * 60 * 60 * 1000;
const idemReg = new Map<string, { cuerpo: string; location: string; creada: number }>();
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Normaliza la Idempotency-Key: ausente = null; inválida (no uuid v4) = 400. */
export function claveIdempotente(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const v = raw.trim();
  if (!UUID_V4.test(v)) throw AppError.validation("Idempotency-Key inválida: mandá un uuid v4");
  return v.toLowerCase();
}

export function idemBuscar(userId: string, key: string): { cuerpo: string; location: string } | null {
  const e = idemReg.get(`${userId}:${key}`);
  if (!e) return null;
  if (Date.now() - e.creada >= IDEM_TTL_MS) {
    idemReg.delete(`${userId}:${key}`);
    return null;
  }
  return { cuerpo: e.cuerpo, location: e.location };
}

export function idemGuardar(userId: string, key: string, cuerpo: string, location: string): void {
  for (const [k, v] of idemReg) {
    if (Date.now() - v.creada >= IDEM_TTL_MS) idemReg.delete(k);
  }
  idemReg.set(`${userId}:${key}`, { cuerpo, location, creada: Date.now() });
}

/** Solo para tests. */
export function _resetIdem(): void {
  idemReg.clear();
}
