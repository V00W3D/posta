// TYPE: Functional
// ROLE: Endpoint GET /admin/users (lista usuarios, solo admin).
// RESPONSIBILITY: Listar con limit/offset en 200 exigiendo AdminUser.
// MAIN OPERATION: listarHandler lista usuarios (la ruta la pone routes.ts).

import type { Context } from "hono";
import { adminUser } from "../../../utils/auth.ts";
import { listarUsuarios } from "../services/admin.ts";

export async function listarHandler(c: Context): Promise<Response> {
  await adminUser(c);
  const filas = await listarUsuarios(c.req.query("limit"), c.req.query("offset"));
  return c.json(filas, 200);
}
