// TYPE: Contract
// ROLE: Contrato del login espejo de contracts/login.rs (identidad + clave).
// RESPONSIBILITY: Definir el esquema de login con mensajes rioplatenses.
// DEFINED: LoginInput.

import * as v from "valibot";
import { str } from "../../../utils/valibot.ts";

export const LoginInput = v.object({
  identity: str(1, 320, "la identidad no puede estar vacía"),
  password: v.pipe(v.string(), v.minLength(1, "la clave no puede estar vacía")),
});

export type LoginInput = v.InferInput<typeof LoginInput>;
