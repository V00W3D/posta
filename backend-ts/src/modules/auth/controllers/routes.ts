// TYPE: Functional
// ROLE: Rutas finas de auth: validan con contracts y delegan a services sin SQL directo.
// RESPONSIBILITY: Mapear HTTP a servicios (cookies, headers, status) espejo del Rust.
// MAIN OPERATION: authRoutes monta las 9 rutas con mismos métodos, status, cuerpos y códigos.

import { Hono, type Context } from "hono";
import { AppError } from "../../../utils/error.ts";
import { authUser, setRefreshCookie, clearRefreshCookie, refreshDeCookie, exigirOrigen, ipDe } from "../../../utils/auth.ts";
import {
  RegisterInput, LoginInput, VerifyRequestInput, VerifyConfirmInput,
  RecoveryRequestInput, RecoveryResetInput, parseBody,
} from "../contracts/contracts.ts";
import {
  registrar, abrirSesion, cerrarSesion, rotarRefresh,
  pedirVerificacion, confirmarVerificacion, pedirRecovery, resetearRecovery,
  type VerifyKind,
} from "../services/auth.ts";

export function authRoutes(): Hono {
  const app = new Hono();

  // Crea la cuenta (sin sesión); 201 {user_id} + Location: /admin/users/{id}.
  app.post("/register", async (c) => {
    const input = await parseBody(RegisterInput, c);
    const userId = await registrar(input);
    c.header("Location", `/admin/users/${userId}`);
    return c.json({ user_id: userId }, 201);
  });

  // Abre sesión access 15 min + refresh 30d en cookie; 201 {token,user_id,username}.
  app.post("/login", async (c) => {
    const input = await parseBody(LoginInput, c);
    const out = await abrirSesion(input.identity, input.password, c.req.header("user-agent") ?? "", ipDe(c));
    c.header("Set-Cookie", setRefreshCookie(out.refreshRaw));
    return c.json({ token: out.token, user_id: out.userId, username: out.username }, 201);
  });

  // Cierra la sesión del portador + familia del refresh; 200 {revoked:true}, limpia cookie.
  app.post("/logout", async (c) => {
    exigirOrigen(c);
    const me = await authUser(c);
    await cerrarSesion(me.sessionId, me.userId, refreshDeCookie(c), ipDe(c));
    c.header("Set-Cookie", clearRefreshCookie());
    return c.json({ revoked: true }, 200);
  });

  // Rota el refresh de la cookie: access nuevo + Set-Cookie nuevo; reuso revoca la familia (401).
  app.post("/auth/refresh", async (c) => {
    exigirOrigen(c);
    const crudo = refreshDeCookie(c);
    if (!crudo) throw AppError.unauthorized();
    const out = await rotarRefresh(crudo, c.req.header("user-agent") ?? "");
    c.header("Set-Cookie", setRefreshCookie(out.refreshRaw));
    return c.json({ token: out.token }, 200);
  });

  // Verificación por canal (email/teléfono de mentira al log): request 201 {expires_in_secs:900}.
  const verifyRequest = (kind: VerifyKind) => async (c: Context) => {
    const me = await authUser(c);
    const input = await parseBody(VerifyRequestInput, c);
    const secs = await pedirVerificacion(me.userId, kind, input.value);
    return c.json({ expires_in_secs: secs }, 201);
  };
  app.post("/verify/email/request", verifyRequest("email_verification"));
  app.post("/verify/phone/request", verifyRequest("phone_verification"));

  // Confirm: 200 {verified:true}, 401 si no coincide, 429 al 5to fallo (invalida el código).
  const verifyConfirm = (kind: VerifyKind, columna: "vemail" | "vphone") => async (c: Context) => {
    const me = await authUser(c);
    const input = await parseBody(VerifyConfirmInput, c);
    await confirmarVerificacion(me.userId, kind, columna, input.code);
    return c.json({ verified: true }, 200);
  };
  app.post("/verify/email/confirm", verifyConfirm("email_verification", "vemail"));
  app.post("/verify/phone/confirm", verifyConfirm("phone_verification", "vphone"));

  // Recovery: siempre 200 sin oráculo (429 con 5 pedidos/email/15min); reset revoca todo.
  app.post("/recovery/request", async (c) => {
    const input = await parseBody(RecoveryRequestInput, c);
    const secs = await pedirRecovery(input.email, ipDe(c));
    return c.json({ expires_in_secs: secs }, 200);
  });
  app.post("/recovery/reset", async (c) => {
    const input = await parseBody(RecoveryResetInput, c);
    await resetearRecovery(input.token, input.new_password);
    return c.json({ reset: true }, 200);
  });

  return app;
}
