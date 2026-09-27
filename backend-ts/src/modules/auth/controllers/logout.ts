// TYPE: Functional
// ROLE: Endpoint POST /logout de auth.
// RESPONSIBILITY: Cerrar sesión del portador + familia refresh (200 {revoked:true}).
// MAIN OPERATION: logoutRoute monta POST /logout exigiendo origen y sesión.

import { Hono } from "hono";
import { authUser, clearRefreshCookie, refreshDeCookie, exigirOrigen, ipDe } from "../../../utils/auth.ts";
import { cerrarSesion } from "../services/logout.ts";

export function logoutRoute(): Hono {
  const app = new Hono();
  // Cierra la sesión del portador + familia del refresh; 200 {revoked:true}, limpia cookie.
  app.post("/logout", async (c) => {
    exigirOrigen(c);
    const me = await authUser(c);
    await cerrarSesion(me.sessionId, me.userId, refreshDeCookie(c), ipDe(c));
    c.header("Set-Cookie", clearRefreshCookie());
    return c.json({ revoked: true }, 200);
  });
  return app;
}
