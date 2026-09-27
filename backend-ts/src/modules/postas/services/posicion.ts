// TYPE: Functional
// ROLE: Movimiento del papelito espejo de services/posicion.rs (solo autor, difunde movida).
// RESPONSIBILITY: Mover la posta propia y avisar al tablero, sin nada de HTTP.
// MAIN OPERATION: moverPosta — mueve; falla si (403 ajena, 404 inexistente).

import { queryOpt, execute, log } from "../../../db.ts";
import { HTTPException } from "hono/http-exception";
import { difundir } from "../../../tablero.ts";
import { POSTA_DETALLE, type PostaRow, postaJson, esUuid } from "./store.ts";

// Mueve el papelito propio; ajena es 403 (se ve la fila, se niega la acción).
export async function moverPosta(userId: string, id: string, x: number, y: number): Promise<Record<string, unknown>> {
  if (!esUuid(id)) throw new HTTPException(404, { message: "No encontrado" });
  const r = await queryOpt<{ author_id: string; author_username: string }>(
    `SELECT p.author_id, u.username AS author_username FROM postas p JOIN users u ON u.id = p.author_id WHERE p.id = $1 AND p.deleted = FALSE`, [id],
  );
  if (!r) throw new HTTPException(404, { message: "No encontrado" });
  if (r.author_id !== userId) throw new HTTPException(403, { message: "Prohibido" });
  const tocadas = await execute(
    `UPDATE postas SET pos_x = $2, pos_y = $3 WHERE id = $1 AND author_id = $4 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`,
    [id, x, y, userId],
  );
  if (tocadas === 0) throw new HTTPException(404, { message: "No encontrado" });
  log("info", "papelito movido", { postaId: id });
  difundir("movida", { id, x, y, actor: r.author_username });
  const out = await queryOpt<PostaRow>(
    `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
  );
  if (!out) throw new HTTPException(404, { message: "No encontrado" });
  return postaJson(out);
}
