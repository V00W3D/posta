// TYPE: Functional
// ROLE: Mapa de rutas de admin: método+path → handler, sin lógica propia.
// RESPONSIBILITY: Declarar las 3 rutas de admin (listar 200, rol 200, baja 204).
// MAIN OPERATION: adminRoutes monta listar/rol/baja exigiendo AdminUser en cada handler.

import { Hono } from "hono";
import { listarHandler } from "./controllers/listar.ts";
import { cambiarRolHandler } from "./controllers/cambiar-rol.ts";
import { bajaHandler } from "./controllers/baja.ts";

export function adminRoutes(): Hono {
  const app = new Hono();
  app.get("/admin/users", listarHandler);
  app.patch("/admin/users/:id/rol", cambiarRolHandler);
  app.delete("/admin/users/:id", bajaHandler);
  return app;
}
