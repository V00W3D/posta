// TYPE: Functional
// ROLE: Runtime stub de dominios no migrados: responde 501 honesto.
// RESPONSIBILITY: Montar rutas espejo con 501 hasta migrar cada dominio.
// MAIN OPERATION: stubRoutes declara las rutas del Rust que aún no migran.

import { Hono } from "hono";

// Rutas espejo del Rust aún no migradas: 501 honesto, no inventa datos.
// entrada: cualquier llamada → transformación: ninguna → resultado: 501 → consumidor: frontend.
const STUBS: Array<[string, string]> = [
  ["post", "/register"],
  ["post", "/login"],
  ["post", "/logout"],
  ["post", "/verify/email"],
  ["post", "/verify/telefono"],
  ["post", "/recovery/iniciar"],
  ["post", "/recovery/confirmar"],
  ["get", "/postas"],
  ["post", "/postas"],
  ["get", "/categorias"],
  ["get", "/zonas"],
  ["post", "/voz/transcribir"],
  ["get", "/admin/users"],
];

export function stubRoutes(): Hono {
  const app = new Hono();
  for (const [method, path] of STUBS) {
    // @ts-expect-error firma dinámica por método
    app[method](path, (c) =>
      c.json({ error: { code: "UNAVAILABLE", message: "aún no migrado al backend-ts" } }, 501),
    );
  }
  return app;
}

/** OpenAPI mínima manual: no se pudre porque lista solo lo implementado. */
export function openApiDoc(): Record<string, unknown> {
  return {
    openapi: "3.1.0",
    info: { title: "posta-backend-ts", version: "0.1.0" },
    paths: {
      "/": { get: { summary: "Liveness: proceso vivo", responses: { "200": { description: "Proceso vivo." } } } },
      "/lista": {
        get: {
          summary: "Readiness: servicio y base",
          responses: { "200": { description: "Servicio y base operativos." }, "503": { description: "La base no responde." } },
        },
      },
      "/openapi.json": { get: { summary: "Spec OpenAPI", responses: { "200": { description: "Spec." } } } },
    },
  };
}
