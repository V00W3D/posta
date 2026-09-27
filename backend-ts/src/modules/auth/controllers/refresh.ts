// TYPE: Functional
// ROLE: Endpoint POST /auth/refresh de auth.
// RESPONSIBILITY: Rotar el refresh de la cookie (200 {token} + Set-Cookie nuevo).
// MAIN OPERATION: refreshRoute monta POST /auth/refresh con reuso que revoca (401).

import { Hono } from "hono";
import { AppError } from "../../../utils/error.ts";
import { setRefreshCookie, refreshDeCookie, exigirOrigen } from "../../../utils/auth.ts";
import { rotarRefresh } from "../services/refresh.ts";

export function refreshRoute(): Hono {
  const app = new Hono();
  // Rota el refresh de la cookie: access nuevo + Set-Cookie nuevo; reuso revoca la familia (401).
  app.post("/auth/refresh", async (c) => {
    exigirOrigen(c);
    const crudo = refreshDeCookie(c);
    if (!crudo) throw AppError.unauthorized();
    const out = await rotarRefresh(crudo, c.req.header("user-agent") ?? "");
    c.header("Set-Cookie", setRefreshCookie(out.refreshRaw));
    return c.json({ token: out.token }, 200);
  });
  return app;
}
