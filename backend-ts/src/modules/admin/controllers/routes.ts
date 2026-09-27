// TYPE: Functional
// ROLE: Composición de endpoints de admin: monta los 3 sub-routers sin lógica propia.
// RESPONSIBILITY: Componer listar/rol/baja en adminRoutes.
// MAIN OPERATION: adminRoutes monta las 3 rutas (listar 200, rol 200, baja 204).

import { Hono } from "hono";
import { listarRoute } from "./listar.ts";
import { cambiarRolRoute } from "./cambiar-rol.ts";
import { bajaRoute } from "./baja.ts";

export function adminRoutes(): Hono {
  const app = new Hono();
  app.route("/", listarRoute());
  app.route("/", cambiarRolRoute());
  app.route("/", bajaRoute());
  return app;
}
