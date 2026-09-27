// TYPE: Functional
// ROLE: App Hono del backend-ts: middlewares, rutas y borde de errores.
// RESPONSIBILITY: Armar la app con request-id, CORS, timeouts y envelope.
// MAIN OPERATION: createApp compone middlewares + salud + stubs + OpenAPI.

import { Hono } from "hono";
import { cors } from "hono/cors";
import { timeout } from "hono/timeout";
import { AppError, errorEnvelope } from "./utils/error.ts";
import { log } from "./utils/db.ts";
import { loadConfig, isCorsOpen } from "./config/index.ts";
import { healthRoutes } from "./modules/health/controllers/routes.ts";
import { openApiDoc } from "./modules/health/contracts/openapi.ts";
import { authRoutes } from "./modules/auth/controllers/routes.ts";
import { postasRoutes } from "./modules/postas/controllers/routes.ts";
import { adminRoutes } from "./modules/admin/controllers/routes.ts";
import { borradoresRoutes } from "./modules/borradores/controllers/routes.ts";
import { vozRoutes } from "./modules/voz/controllers/routes.ts";
import { tableroVivo, websocket } from "./tablero.ts";

export { websocket };

export function createApp(): Hono<{ Variables: { requestId: string } }> {
  const cfg = loadConfig();
  const app = new Hono<{ Variables: { requestId: string } }>();

  // X-Request-Id: propaga el entrante o genera uno; siempre se devuelve.
  app.use("*", async (c, next) => {
    const incoming = c.req.header("X-Request-Id");
    const id = incoming?.trim() || crypto.randomUUID();
    c.set("requestId", id);
    await next();
    c.header("X-Request-Id", id);
  });

  app.use("*", cors({ origin: (o) => (isCorsOpen(cfg.corsOrigins) ? "*" : cfg.corsOrigins.includes(o) ? o : null), credentials: true }));

  // Timeouts: 30s general, 120s para voz.
  app.use("/voz/*", timeout(120_000));
  app.use("*", timeout(30_000));

  // Log JSON estructurado por request (sin PII).
  app.use("*", async (c, next) => {
    const t0 = Date.now();
    await next();
    log("info", "request", {
      method: c.req.method,
      path: c.req.path,
      status: c.res.status,
      ms: Date.now() - t0,
      requestId: c.get("requestId"),
    });
  });

  app.use("*", async (c, next) => {
    await next();
    c.header("Cache-Control", "no-store");
  });

  app.route("/", healthRoutes());
  app.route("/", tableroVivo());
  app.route("/", authRoutes());
  app.route("/", postasRoutes());
  app.route("/", adminRoutes());
  app.route("/", borradoresRoutes());
  app.route("/", vozRoutes());
  app.get("/openapi.json", (c) => {
    c.header("Cache-Control", "no-store");
    return c.json(openApiDoc());
  });

  app.notFound((c) => c.json({ error: { code: "NOT_FOUND", message: "No encontrado" } }, 404));

  // Borde único de errores: todo AppError va al envelope; lo demás es 500 genérico.
  app.onError((e, c) => {
    const rid = c.get("requestId") as string | undefined;
    if (e instanceof AppError) {
      if (e.status >= 500) log("error", "app error 5xx", { code: e.code, requestId: rid });
      else if (e.status === 429) log("warn", "app error 429", { code: e.code, requestId: rid });
      else log("info", "app error 4xx", { code: e.code, requestId: rid });
      if (e.retryAfterSecs != null) c.header("Retry-After", String(e.retryAfterSecs));
      return c.json(errorEnvelope(e), e.status as 400);
    }
    log("error", "app error 5xx", { code: "INTERNAL", causa: String((e as Error)?.message ?? e), requestId: rid });
    return c.json({ error: { code: "INTERNAL", message: "Error interno del servidor" } }, 500);
  });

  return app;
}
