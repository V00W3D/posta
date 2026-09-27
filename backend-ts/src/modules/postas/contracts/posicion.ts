// TYPE: Contract
// ROLE: Contrato de posición espejo de contracts/posicion.rs (x/y del papelito).
// RESPONSIBILITY: Definir el esquema de movimiento con mensajes rioplatenses.
// DEFINED: PosicionInput.

import * as v from "valibot";

export const PosicionInput = v.object({
  x: v.pipe(v.number(), v.minValue(-100000), v.maxValue(100000)),
  y: v.pipe(v.number(), v.minValue(-100000), v.maxValue(100000)),
});
