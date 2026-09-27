// TYPE: Functional
// ROLE: Reserva claim espejo de services/reservar.rs (24h, ajena, no resuelta).
// RESPONSIBILITY: Reservar postas claim con carrera atómica, sin nada de HTTP.
// MAIN OPERATION: reservarPosta — reserva; falla si (400 autor/resuelta/no-claim, 404, 409 ocupada).

import { queryOpt, execute, log } from "../../../utils/db.ts";
import { AppError } from "../../../utils/error.ts";
import { POSTA_DETALLE, type PostaRow, postaJson, esUuid } from "./store.ts";

// Reserva una posta claim ajena (24h); autor/resuelta/no-claim es 400, ocupada es 409.
export async function reservarPosta(userId: string, id: string): Promise<Record<string, unknown>> {
  if (!esUuid(id)) throw AppError.notFound();
  const est = await queryOpt<{ author_id: string; reservada_por: string | null; reservada_at: string | null; resolved: boolean; regla_resolucion: string }>(
    `SELECT author_id, reservada_por, reservada_at, resolved, regla_resolucion FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`, [id],
  );
  if (!est) throw AppError.notFound();
  if (est.author_id === userId) throw AppError.validation("el autor no reserva, confirma con resolver");
  if (est.resolved) throw AppError.validation("la posta ya está resuelta");
  if (est.regla_resolucion !== "claim") throw AppError.validation("solo las postas claim se reservan");
  const vigente = est.reservada_por && est.reservada_at && Date.now() - new Date(est.reservada_at).getTime() < 24 * 3600 * 1000;
  if (vigente) throw AppError.conflict("la posta ya está reservada");
  const tocadas = await execute(
    `UPDATE postas SET reservada_por = $2, reservada_at = now() WHERE id = $1 AND deleted = FALSE AND resolved = FALSE AND (expires_at IS NULL OR expires_at > now()) AND (reservada_por IS NULL OR reservada_at <= now() - interval '24 hours')`,
    [id, userId],
  );
  if (tocadas === 0) throw AppError.conflict("la posta ya está reservada");
  log("info", "posta reservada", { postaId: id });
  const r = await queryOpt<PostaRow>(
    `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
  );
  if (!r) throw AppError.notFound();
  return postaJson(r);
}
