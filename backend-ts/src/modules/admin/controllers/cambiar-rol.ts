// TYPE: Functional
// ROLE: Endpoint PATCH /admin/users/:id/rol (cambia el rol, solo admin).
// RESPONSIBILITY: Cambiar rol con log de auditoría y devolver la fila en 200.
// MAIN OPERATION: cambiarRolRoute monta PATCH /admin/users/:id/rol (200).

import { Hono } from "hono";
import { log } from "../../../utils/db.ts";
import { adminUser, ipDe } from "../../../utils/auth.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { CambiarRolInput } from "../contracts/admin.ts";
import { cambiarRol } from "../services/admin.ts";

export function cambiarRolRoute(): Hono {
  const app = new Hono();
  app.patch("/admin/users/:id/rol", async (c) => {
    const admin = await adminUser(c);
    const id = c.req.param("id");
    const input = await parseBody(CambiarRolInput, c);
    const fila = await cambiarRol(id, input.role);
    log("info", "rol cambiado", { userId: id, actor: admin.userId, ip: ipDe(c) });
    return c.json(fila, 200);
  });
  return app;
}
