// TYPE: Functional
// ROLE: Endpoint DELETE /admin/users/:id (baja lógica, solo admin).
// RESPONSIBILITY: Dar de baja con log de auditoría y 204 sin cuerpo.
// MAIN OPERATION: bajaHandler da de baja (la ruta la pone routes.ts).

import type { Context } from "hono";
import { log } from "../../../utils/db.ts";
import { adminUser, ipDe } from "../../../utils/auth.ts";
import { darDeBaja } from "../services/admin.ts";

export async function bajaHandler(c: Context): Promise<Response> {
  const admin = await adminUser(c);
  const id = c.req.param("id") as string;
  await darDeBaja(id);
  log("info", "usuario dado de baja", { userId: id, actor: admin.userId, ip: ipDe(c) });
  return c.body(null, 204);
}
