// TYPE: Functional
// ROLE: Alta de cuentas espejo de services/register.rs (sin sesión, devuelve user_id).
// RESPONSIBILITY: Crear usuario, sexos y nombres en una transacción, sin nada de HTTP.
// MAIN OPERATION: registrar — crea la cuenta; falla si (duplicado, rol/sexo inválido).

import { hashPassword } from "../../../crypto.ts";
import { queryOpt, queryOne, log } from "../../../db.ts";
import { tx } from "../../../db.ts";
import { HTTPException } from "hono/http-exception";
import { normalizarRegister, type RegisterInput } from "../contracts/register.ts";

// Crea la cuenta (sin sesión); devuelve el user_id.
export async function registrar(input: RegisterInput): Promise<string> {
  const norm = normalizarRegister(input);
  if (norm.last_names.length === 0) throw new HTTPException(400, { message: "Datos inválidos: " + ("last_names: de 1 a 10 apellidos") });
  const passHash = await hashPassword(norm.password);
  const userId = await tx(async (t) => {
    const rol = await t.queryOne<{ id: string }>(`SELECT id FROM roles WHERE name = 'user'`, []);
    if (!rol?.id) throw new HTTPException(500, { message: "Error interno del servidor" });
    let sexId: string | null = null;
    if (norm.sex ?? "otro") {
      const s = await t.queryOpt<{ id: string }>(`SELECT id FROM sexes WHERE name = $1`, [norm.sex ?? "otro"]);
      if (!s) {
        const ins = await t.query<{ id: string }>(`INSERT INTO sexes (name) VALUES ($1) ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`, [norm.sex ?? "otro"]);
        sexId = ins[0]?.id ?? null;
      } else sexId = s.id;
    }
    const u = await t.queryOne<{ id: string }>(
      `INSERT INTO users (username, pass_hash, email, role_id, phone, sex_id) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [norm.username, passHash, norm.email, rol.id, norm.phone ?? null, sexId],
    );
    const nombres: Array<[string, string, number]> = [
      ["first", norm.first_name, 1],
      ...(norm.middle_names ?? []).map((n, i): [string, string, number] => ["additional", n, i + 1]),
      ...norm.last_names.map((n, i): [string, string, number] => ["last", n, i + 1]),
    ];
    for (const [k, n, p] of nombres) {
      await t.execute(`INSERT INTO user_names (user_id, kind, name, position) VALUES ($1,$2,$3,$4)`, [u.id, k, n, p]);
    }
    return u.id as string;
  });
  log("info", "usuario registrado", { userId });
  return userId;
}
