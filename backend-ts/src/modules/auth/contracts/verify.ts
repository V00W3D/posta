// TYPE: Contract
// ROLE: Contratos de verificación espejo de contracts/verify.rs (pedido + confirmación).
// RESPONSIBILITY: Definir los esquemas de verify por canal con mensajes rioplatenses.
// DEFINED: VerifyRequestInput y VerifyConfirmInput.

import * as v from "valibot";
const str = (min: number, max: number, msg: string) => v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const VerifyRequestInput = v.object({
  value: str(3, 320, "el destino no puede estar vacío"),
});

export const VerifyConfirmInput = v.object({
  code: v.pipe(v.string(), v.length(6, "el código mide 6 dígitos")),
});
