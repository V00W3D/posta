// TYPE: Contract
// ROLE: Contrato de admin: cambio de rol espejo del Rust.
// RESPONSIBILITY: Definir el esquema de cambio de rol con mensajes rioplatenses.
// DEFINED: CambiarRolInput.

import * as v from "valibot";

export const CambiarRolInput = v.object({
  role: v.pipe(v.string(), v.minLength(1, "el rol es obligatorio")),
});
