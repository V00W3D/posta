// TYPE: Functional
// ROLE: Endpoint DELETE /admin/users/:id (baja lógica, solo admin).
// RESPONSIBILITY: Dar de baja con log de auditoría y 204 sin cuerpo.
// MAIN OPERATION: bajaRoute monta DELETE /admin/users/:id (204).

import { Hono } from "hono";
import { log } from "../../../utils/db.ts";
import { adminUser, ipDe } from "../../../utils/auth.ts";
import { darDeBaja } from "../services/admin.ts";

export function bajaRoute(): Hono {
  const app = new Hono();
  app.delete("/admin/users/:id", async (c) => {
    const admin = await adminUser(c);
    const id = c.req.param("id");
    await darDeBaja(id);
    log("info", "usuario dado de baja", { userId: id, actor: admin.userId, ip: ipDe(c) });
    return c.body(null, 204);
  });
  return app;
}
