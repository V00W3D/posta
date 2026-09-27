// TYPE: Functional
// ROLE: Rutas de salud: liveness GET / + HEAD / y readiness GET /lista.
// RESPONSIBILITY: Responder liveness sin DB y readiness con SELECT 1.
// MAIN OPERATION: healthRoutes monta las tres sondas con Cache-Control: no-store.

import { Hono } from "hono";
import { query } from "../utils/db.ts";

const START = Date.now();
const SERVICE = "posta-backend-ts";
const VERSION = "0.1.0";

function noStore(c: { header: (k: string, v: string) => void }): void {
  c.header("Cache-Control", "no-store");
}

// Liveness puro: proceso vivo, siempre 200 sin tocar la base.
export function healthRoutes(): Hono {
  const app = new Hono();

  app.get("/", (c) => {
    noStore(c);
    return c.json({
      status: "ok",
      service: SERVICE,
      version: VERSION,
      uptime_s: Math.floor((Date.now() - START) / 1000),
    });
  });

  app.on("HEAD", ["/"], (c) => {
    noStore(c);
    return c.body(null, 200);
  });

  // Readiness: 200 ok o 503 degraded, mismo objeto para diagnosticar.
  app.get("/lista", async (c) => {
    noStore(c);
    const start = Date.now();
    let dbStatus: { status: string; latency_ms: number | null; error: string | null };
    try {
      const res = await Promise.race([
        query("SELECT 1", []),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 2000)),
      ]);
      void res;
      dbStatus = { status: "ok", latency_ms: Date.now() - start, error: null };
    } catch (e) {
      const msg = String((e as Error)?.message ?? "");
      dbStatus = {
        status: "error",
        latency_ms: null,
        error: msg.includes("timeout") ? "timeout" : "error",
      };
    }
    const ok = dbStatus.status === "ok";
    return c.json(
      {
        status: ok ? "ok" : "degraded",
        service: SERVICE,
        version: VERSION,
        uptime_s: Math.floor((Date.now() - START) / 1000),
        db: dbStatus,
      },
      ok ? 200 : 503,
    );
  });

  return app;
}
