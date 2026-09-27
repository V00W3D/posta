// TYPE: Functional
// ROLE: Endpoint POST /login de auth.
// RESPONSIBILITY: Abrir sesión (201 {token,user_id,username} + cookie refresh).
// MAIN OPERATION: loginRoute monta POST /login con parseBody(LoginInput).

import { Hono } from "hono";
import { authUser, setRefreshCookie, clearRefreshCookie, refreshDeCookie, exigirOrigen, ipDe } from "../../../utils/auth.ts";
import { parseBody } from "../../../utils/valibot.ts";
import { LoginInput } from "../contracts/login.ts";
import { abrirSesion } from "../services/login.ts";

export function loginRoute(): Hono {
  const app = new Hono();
  // Abre sesión access 15 min + refresh 30d en cookie; 201 {token,user_id,username}.
  app.post("/login", async (c) => {
    const input = await parseBody(LoginInput, c);
    const out = await abrirSesion(input.identity, input.password, c.req.header("user-agent") ?? "", ipDe(c));
    c.header("Set-Cookie", setRefreshCookie(out.refreshRaw));
    return c.json({ token: out.token, user_id: out.userId, username: out.username }, 201);
  });
  return app;
}
