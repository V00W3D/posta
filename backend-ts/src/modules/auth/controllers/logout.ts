// TYPE: Functional
// ROLE: Endpoint POST /logout de auth.
// RESPONSIBILITY: Cerrar sesión del portador + familia refresh (200 {revoked:true}).
// MAIN OPERATION: logoutHandler cierra sesión exigiendo origen (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser, clearRefreshCookie, refreshDeCookie, exigirOrigen, ipDe } from "../../../utils/auth.ts";
import { cerrarSesion } from "../services/logout.ts";

// Cierra la sesión del portador + familia del refresh; 200 {revoked:true}, limpia cookie.
export async function logoutHandler(c: Context): Promise<Response> {
  exigirOrigen(c);
  const me = await authUser(c);
  await cerrarSesion(me.sessionId, me.userId, refreshDeCookie(c), ipDe(c));
  c.header("Set-Cookie", clearRefreshCookie());
  return c.json({ revoked: true }, 200);
}
