// TYPE: Contract
// ROLE: Contratos del chat y encuentro espejo de contracts/mensajes.rs.
// RESPONSIBILITY: Definir esquemas de mensaje y encuentro con mensajes rioplatenses.
// DEFINED: CrearMensajeInput y EncuentroInput.

import * as v from "valibot";
const str = (min: number, max: number, msg: string) => v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const CrearMensajeInput = v.object({
  cuerpo: str(1, 1000, "el cuerpo mide 1 a 1000 caracteres"),
});

export const EncuentroInput = v.object({
  lugar: str(1, 200, "lugar y cuándo miden 1 a 200 caracteres"),
  cuando: str(1, 200, "lugar y cuándo miden 1 a 200 caracteres"),
});
