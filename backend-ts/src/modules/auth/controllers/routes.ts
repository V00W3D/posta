// TYPE: Functional
// ROLE: Composición de endpoints de auth: monta los 10 sub-routers sin lógica propia.
// RESPONSIBILITY: Componer register/login/logout/refresh/verify×4/recovery×2 en authRoutes.
// MAIN OPERATION: authRoutes monta las 10 rutas con mismos métodos, status, cuerpos y códigos.

import { Hono } from "hono";
import { registerRoute } from "./register.ts";
import { loginRoute } from "./login.ts";
import { logoutRoute } from "./logout.ts";
import { refreshRoute } from "./refresh.ts";
import { verifyEmailRequestRoute } from "./verify-email-request.ts";
import { verifyPhoneRequestRoute } from "./verify-phone-request.ts";
import { verifyEmailConfirmRoute } from "./verify-email-confirm.ts";
import { verifyPhoneConfirmRoute } from "./verify-phone-confirm.ts";
import { recoveryRequestRoute } from "./recovery-request.ts";
import { recoveryResetRoute } from "./recovery-reset.ts";

export function authRoutes(): Hono {
  const app = new Hono();
  app.route("/", registerRoute());
  app.route("/", loginRoute());
  app.route("/", logoutRoute());
  app.route("/", refreshRoute());
  app.route("/", verifyEmailRequestRoute());
  app.route("/", verifyPhoneRequestRoute());
  app.route("/", verifyEmailConfirmRoute());
  app.route("/", verifyPhoneConfirmRoute());
  app.route("/", recoveryRequestRoute());
  app.route("/", recoveryResetRoute());
  return app;
}
