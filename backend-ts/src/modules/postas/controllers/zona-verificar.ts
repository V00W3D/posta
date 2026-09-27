// TYPE: Functional
// ROLE: Endpoint GET /zona/verificar (punto contra polígonos publicados).
// RESPONSIBILITY: Validar lat/lng con ZonaQuery (400 si falla) y verificar.
// MAIN OPERATION: zonaVerificarRoute monta GET /zona/verificar (200).

import { Hono } from "hono";
import { safeParse as safeParseZona } from "valibot";
import { AppError } from "../../../utils/error.ts";
import { ZonaQuery } from "../contracts/postas.ts";
import { verificarZona } from "../services/postas.ts";

export function zonaVerificarRoute(): Hono {
  const app = new Hono();
  // Verifica un punto contra los polígonos publicados.
  app.get("/zona/verificar", async (c) => {
    const q = c.req.query();
    const lat = Number(q["lat"]);
    const lng = Number(q["lng"]);
    const v = safeParseZona(ZonaQuery, { lat, lng });
    if (!v.success) {
      throw AppError.validation(v.issues.map((i) => `${(i.path ?? []).map((p) => String((p as { key?: unknown }).key ?? "")).filter(Boolean).join(".") || "query"}: ${i.message}`).join("; "));
    }
    return c.json(await verificarZona(v.output.lat, v.output.lng), 200);
  });
  return app;
}
