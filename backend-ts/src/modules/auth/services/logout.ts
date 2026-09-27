// TYPE: Functional
// ROLE: Cierre de sesión espejo de services/logout.rs (revoca access + familia refresh).
// RESPONSIBILITY: Revocar la sesión del portador, sin nada de HTTP.
// MAIN OPERATION: cerrarSesion — revoca; idempotente (revocar dos veces sigue siendo éxito).

import { hashToken } from "../../../crypto.ts";
import { execute, log } from "../../../utils/db.ts";

// Cierra la sesión del portador + familia del refresh.
export async function cerrarSesion(sessionId: string, userId: string, refreshCrudo: string | null, ip: string): Promise<void> {
  await execute(`UPDATE sessions SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL`, [sessionId]);
  if (refreshCrudo) {
    await execute(
      `UPDATE refresh_tokens SET revocado_at = now() WHERE familia IN (SELECT familia FROM refresh_tokens WHERE token_hash = $1) AND revocado_at IS NULL`,
      [hashToken(refreshCrudo.trim())],
    );
  }
  log("info", "sesión cerrada", { userId, ip });
}
