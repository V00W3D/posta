// TYPE: Functional
// ROLE: Baja lógica propia espejo de services/borrar.rs (deleted, difunde borrada).
// RESPONSIBILITY: Archivar la posta propia, sin nada de HTTP.
// MAIN OPERATION: borrarPosta — archiva; falla si (404 ajena o inexistente).

import { execute, log } from "../../../db.ts";
import { HTTPException } from "hono/http-exception";
import { difundir } from "../../../tablero.ts";
import { esUuid, usernameDe } from "./store.ts";

// Archiva la posta propia (baja lógica).
export async function borrarPosta(userId: string, id: string): Promise<void> {
  if (!esUuid(id)) throw new HTTPException(404, { message: "No encontrado" });
  const tocadas = await execute(
    `UPDATE postas SET deleted = TRUE, deleted_at = now() WHERE id = $1 AND author_id = $2 AND deleted = FALSE`, [id, userId],
  );
  if (tocadas === 0) throw new HTTPException(404, { message: "No encontrado" });
  log("info", "posta borrada", { postaId: id });
  difundir("borrada", { id, actor: await usernameDe(userId) });
}
