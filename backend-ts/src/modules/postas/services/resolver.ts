// TYPE: Functional
// ROLE: Cierre propio espejo de services/resolver.rs (la regla expira se cierra sola).
// RESPONSIBILITY: Marcar resuelta la posta propia y avisar al tablero, sin HTTP.
// MAIN OPERATION: resolverPosta — resuelve (idempotente); falla si (400 expira, 404 ajena).

import { queryOpt, execute, log } from "../../../db.ts";
import { HTTPException } from "hono/http-exception";
import { difundir } from "../../../tablero.ts";
import { POSTA_DETALLE, type PostaRow, postaJson, esUuid, usernameDe } from "./store.ts";

// Marca la posta propia como resuelta (expira se cierra sola: 400).
export async function resolverPosta(userId: string, id: string): Promise<Record<string, unknown>> {
  if (!esUuid(id)) throw new HTTPException(404, { message: "No encontrado" });
  const est = await queryOpt<{ regla_resolucion: string; resolved: boolean }>(
    `SELECT regla_resolucion, resolved FROM postas WHERE id = $1 AND author_id = $2 AND deleted = FALSE`, [id, userId],
  );
  if (!est) throw new HTTPException(404, { message: "No encontrado" });
  if (est.resolved) {
    const r = await queryOpt<PostaRow>(
      `SELECT p.id, p.author_id, u.username AS author_username, c.slug AS categoria, p.titulo, p.cuerpo, p.tag, p.foto, p.lat, p.lng, p.zone, p.pos_x, p.pos_y, p.regla_resolucion, p.resolved, p.estilo::TEXT AS estilo, p.created_at, p.expires_at
       FROM postas p JOIN users u ON u.id = p.author_id JOIN categorias c ON c.id = p.categoria_id WHERE p.id = $1 AND p.deleted = FALSE`, [id],
    );
    if (!r) throw new HTTPException(404, { message: "No encontrado" });
    return postaJson(r);
  }
  if (est.regla_resolucion === "expira") throw new HTTPException(400, { message: "Datos inválidos: " + ("la regla expira se cierra sola, no se marca") });
  await execute(
    `UPDATE postas SET resolved = TRUE, resolved_by = $2 WHERE id = $1 AND author_id = $2 AND deleted = FALSE AND resolved = FALSE AND (expires_at IS NULL OR expires_at > now())`,
    [id, userId],
  );
  difundir("resuelta", { id, actor: await usernameDe(userId) });
  const r = await queryOpt<PostaRow>(
    `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
  );
  if (!r) throw new HTTPException(404, { message: "No encontrado" });
  return postaJson(r);
}
