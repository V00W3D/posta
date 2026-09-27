// TYPE: Contract
// ROLE: Ayudas compartidas de los contratos de postas (base valibot del alta/edición).
// RESPONSIBILITY: Definir str, rango y PostaItemInput sin schemas propios.
// DEFINED: str, rango y PostaItemInput.

import * as v from "valibot";

export const str = (min: number, max: number, msg: string) =>
  v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const rango = (min: number, max: number, msg: string) =>
  v.pipe(v.number(), v.minValue(min, msg), v.maxValue(max, msg));

export const PostaItemInput = v.object({
  kind: v.string(),
  label: v.optional(v.string()),
  data: v.optional(v.unknown(), {}),
});
