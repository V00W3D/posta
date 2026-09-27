// TYPE: Functional
// ROLE: Endpoints de admin espejo del Rust: listar usuarios, cambiar rol y baja (último resguardo).
// RESPONSIBILITY: Exigir AdminUser y frenar con 409 lo que dejaría al sistema sin admin.
// MAIN OPERATION: adminRoutes monta las 3 rutas (listar 200, rol 200, baja 204).

import { Hono } from "hono";
import { query, queryOpt, queryOne, execute, log } from "../utils/db.ts";
import { AppError } from "../utils/error.ts";
import { adminUser, ipDe } from "../utils/auth.ts";
import { CambiarRolInput, parseBody } from "./auth/contracts.ts";

async function esUltimoAdmin(id: string): Promise<boolean> {
  const r = await queryOne<{ otros: string; propio: string }>(
    `SELECT COUNT(*) FILTER (WHERE u.id <> $1) AS otros, COUNT(*) FILTER (WHERE u.id = $1) AS propio
     FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'admin' AND u.deleted = FALSE`, [id],
  );
  return Number(r.propio) > 0 && Number(r.otros) + Number(r.propio) <= 1;
}

export function adminRoutes(): Hono {
  const app = new Hono();

  // Lista usuarios no borrados con su rol (limit default 20 máx 100, offset default 0).
  app.get("/admin/users", async (c) => {
    await adminUser(c);
    const limit = Number(c.req.query("limit") ?? 20);
    const offset = Number(c.req.query("offset") ?? 0);
    if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw AppError.validation("limit: limit va de 1 a 100");
    if (!Number.isInteger(offset) || offset < 0) throw AppError.validation("offset: offset no es negativo");
    const filas = await query(
      `SELECT u.id, u.username, u.email, r.name AS role, u.created_at FROM users u JOIN roles r ON r.id = u.role_id
       WHERE u.deleted = FALSE ORDER BY u.created_at DESC LIMIT $1 OFFSET $2`, [limit, offset],
    );
    return c.json(filas, 200);
  });

  // Cambia el rol (admin|user); al último admin es 409.
  app.patch("/admin/users/:id/rol", async (c) => {
    const admin = await adminUser(c);
    const id = c.req.param("id");
    const input = await parseBody(CambiarRolInput, c);
    const role = input.role.trim();
    if (role !== "admin" && role !== "user") throw AppError.validation("role vale admin o user");
    if (role === "user" && (await esUltimoAdmin(id))) {
      throw AppError.conflict("no podés sacarle el rol al último admin, pasale primero el rol a otro");
    }
    const tocadas = await execute(
      `UPDATE users SET role_id = (SELECT id FROM roles WHERE name = $2) WHERE id = $1 AND deleted = FALSE`, [id, role],
    );
    if (tocadas === 0) throw AppError.notFound();
    log("info", "rol cambiado", { userId: id, actor: admin.userId, ip: ipDe(c) });
    const fila = await queryOpt(
      `SELECT u.id, u.username, u.email, r.name AS role, u.created_at FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`, [id],
    );
    if (!fila) throw AppError.notFound();
    return c.json(fila, 200);
  });

  // Baja lógica; al último admin es 409; 204 sin cuerpo.
  app.delete("/admin/users/:id", async (c) => {
    const admin = await adminUser(c);
    const id = c.req.param("id");
    if (await esUltimoAdmin(id)) {
      throw AppError.conflict("no podés borrar al último admin, pasale primero el rol a otro");
    }
    const tocadas = await execute(`UPDATE users SET deleted_at = now() WHERE id = $1 AND deleted = FALSE`, [id]);
    if (tocadas === 0) throw AppError.notFound();
    log("info", "usuario dado de baja", { userId: id, actor: admin.userId, ip: ipDe(c) });
    return c.body(null, 204);
  });

  return app;
}
