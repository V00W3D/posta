// TYPE: Functional
// ROLE: Rutas finas de admin: exigen AdminUser, validan con contracts y delegan a services.
// RESPONSIBILITY: Mapear HTTP a servicios sin SQL directo.
// MAIN OPERATION: adminRoutes monta las 3 rutas (listar 200, rol 200, baja 204).

import { Hono } from "hono";
import { log } from "../../../utils/db.ts";
import { adminUser, ipDe } from "../../../utils/auth.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { CambiarRolInput } from "../contracts/admin.ts";
import { listarUsuarios, cambiarRol, darDeBaja } from "../services/admin.ts";

export function adminRoutes(): Hono {
  const app = new Hono();

  app.get("/admin/users", async (c) => {
    await adminUser(c);
    const filas = await listarUsuarios(c.req.query("limit"), c.req.query("offset"));
    return c.json(filas, 200);
  });

  app.patch("/admin/users/:id/rol", async (c) => {
    const admin = await adminUser(c);
    const id = c.req.param("id");
    const input = await parseBody(CambiarRolInput, c);
    const fila = await cambiarRol(id, input.role);
    log("info", "rol cambiado", { userId: id, actor: admin.userId, ip: ipDe(c) });
    return c.json(fila, 200);
  });

  app.delete("/admin/users/:id", async (c) => {
    const admin = await adminUser(c);
    const id = c.req.param("id");
    await darDeBaja(id);
    log("info", "usuario dado de baja", { userId: id, actor: admin.userId, ip: ipDe(c) });
    return c.body(null, 204);
  });

  return app;
}
