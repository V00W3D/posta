// TYPE: Functional
// ROLE: Endpoint PATCH /admin/users/:id/rol (cambia el rol, solo admin).
// RESPONSIBILITY: Cambiar rol con log de auditoría y devolver la fila en 200.
// MAIN OPERATION: cambiarRolHandler cambia el rol (la ruta la pone routes.ts).

import type { Context } from "hono";
import { log } from "../../../utils/db.ts";
import { adminUser, ipDe } from "../../../utils/auth.ts";
import { parseBody } from "../../../utils/valibot.ts";
import { CambiarRolInput } from "../contracts/admin.ts";
import { cambiarRol } from "../services/admin.ts";

export async function cambiarRolHandler(c: Context): Promise<Response> {
  const admin = await adminUser(c);
  const id = c.req.param("id") as string;
  const input = await parseBody(CambiarRolInput, c);
  const fila = await cambiarRol(id, input.role);
  log("info", "rol cambiado", { userId: id, actor: admin.userId, ip: ipDe(c) });
  return c.json(fila, 200);
}
