// TYPE: Functional
// ROLE: Estilo del papelito de postas (normalización con defaults y 400 fuera de lista).
// RESPONSIBILITY: Normalizar el estilo del alta/edición sin DB ni HTTP.
// MAIN OPERATION: normalizarEstilo — papelito con defaults; fuera de lista es 400.

import { HTTPException } from "hono/http-exception";

// Normaliza el papelito con defaults; fuera de lista es 400.
export function normalizarEstilo(v: unknown): Record<string, unknown> {
  const mala = (c: string): HTTPException => new HTTPException(400, { message: "Datos inválidos: " + `estilo.${c} inválido` });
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
