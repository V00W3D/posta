// TYPE: Functional
// ROLE: Endpoint GET /admin/users (lista usuarios, solo admin).
// RESPONSIBILITY: Listar con limit/offset en 200 exigiendo AdminUser.
// MAIN OPERATION: listarRoute monta GET /admin/users (200).

import { Hono } from "hono";
import { adminUser } from "../../../utils/auth.ts";
import { listarUsuarios } from "../services/admin.ts";

export function listarRoute(): Hono {
  const app = new Hono();
  app.get("/admin/users", async (c) => {
    await adminUser(c);
    const filas = await listarUsuarios(c.req.query("limit"), c.req.query("offset"));
    return c.json(filas, 200);
  });
  return app;
}
