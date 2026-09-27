// TYPE: Functional
// ROLE: Lógica de admin espejo del Rust: listar usuarios, cambiar rol y baja (último resguardo).
// RESPONSIBILITY: Operar usuarios con Drizzle/SQL sin nada de HTTP; frena con 409 lo que deje sin admin.
// MAIN OPERATION: listarUsuarios, cambiarRol y darDeBaja (el controller exige AdminUser y loguea).

import { query, queryOpt, queryOne, execute } from "../../../db.ts";
import { HTTPException } from "hono/http-exception";

async function esUltimoAdmin(id: string): Promise<boolean> {
  const r = await queryOne<{ otros: string; propio: string }>(
    `SELECT COUNT(*) FILTER (WHERE u.id <> $1) AS otros, COUNT(*) FILTER (WHERE u.id = $1) AS propio
     FROM users u JOIN roles r ON r.id = u.role_id WHERE r.name = 'admin' AND u.deleted = FALSE`, [id],
  );
  return Number(r.propio) > 0 && Number(r.otros) + Number(r.propio) <= 1;
}

// Lista usuarios no borrados con su rol (limit default 20 máx 100, offset default 0).
export async function listarUsuarios(limitRaw: string | undefined, offsetRaw: string | undefined): Promise<Record<string, unknown>[]> {
  const limit = Number(limitRaw ?? 20);
  const offset = Number(offsetRaw ?? 0);
  if (!Number.isInteger(limit) || limit < 1 || limit > 100) throw new HTTPException(400, { message: "Datos inválidos: " + ("limit: limit va de 1 a 100") });
  if (!Number.isInteger(offset) || offset < 0) throw new HTTPException(400, { message: "Datos inválidos: " + ("offset: offset no es negativo") });
  return query(
    `SELECT u.id, u.username, u.email, r.name AS role, u.created_at FROM users u JOIN roles r ON r.id = u.role_id
     WHERE u.deleted = FALSE ORDER BY u.created_at DESC LIMIT $1 OFFSET $2`, [limit, offset],
  );
}

// Cambia el rol (admin|user); al último admin es 409.
export async function cambiarRol(id: string, roleRaw: string): Promise<Record<string, unknown>> {
  const role = roleRaw.trim();
  if (role !== "admin" && role !== "user") throw new HTTPException(400, { message: "Datos inválidos: " + ("role vale admin o user") });
  if (role === "user" && (await esUltimoAdmin(id))) {
    throw new HTTPException(409, { message: "no podés sacarle el rol al último admin, pasale primero el rol a otro" });
  }
  const tocadas = await execute(
    `UPDATE users SET role_id = (SELECT id FROM roles WHERE name = $2) WHERE id = $1 AND deleted = FALSE`, [id, role],
  );
  if (tocadas === 0) throw new HTTPException(404, { message: "No encontrado" });
  const fila = await queryOpt(
    `SELECT u.id, u.username, u.email, r.name AS role, u.created_at FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = $1`, [id],
  );
  if (!fila) throw new HTTPException(404, { message: "No encontrado" });
  return fila;
}

// Baja lógica; al último admin es 409.
export async function darDeBaja(id: string): Promise<void> {
  if (await esUltimoAdmin(id)) {
    throw new HTTPException(409, { message: "no podés borrar al último admin, pasale primero el rol a otro" });
  }
  const tocadas = await execute(`UPDATE users SET deleted_at = now() WHERE id = $1 AND deleted = FALSE`, [id]);
  if (tocadas === 0) throw new HTTPException(404, { message: "No encontrado" });
}
