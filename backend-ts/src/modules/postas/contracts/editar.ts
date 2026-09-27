// TYPE: Contract
// ROLE: Contrato de edición espejo de contracts/editar.rs (todo opcional, lat/lng juntos).
// RESPONSIBILITY: Definir el esquema de edición parcial con mensajes rioplatenses.
// DEFINED: EditarPostaInput.

import * as v from "valibot";
const str = (min: number, max: number, msg: string) => v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));
const rango = (min: number, max: number, msg: string) => v.pipe(v.number(), v.minValue(min, msg), v.maxValue(max, msg));

export const EditarPostaInput = v.object({
  categoria: v.optional(v.pipe(v.string(), v.minLength(1, "la categoría es obligatoria"))),
  titulo: v.optional(str(3, 120, "el título mide 3 a 120 caracteres")),
  cuerpo: v.optional(v.pipe(v.string(), v.maxLength(2000, "el cuerpo mide 2000 como máximo"))),
  tag: v.optional(v.string()),
  foto: v.optional(v.pipe(v.string(), v.url("la foto tiene que ser una URL válida"))),
  zone: v.optional(v.string()),
  lat: v.optional(rango(-90, 90, "lat fuera de rango")),
  lng: v.optional(rango(-180, 180, "lng fuera de rango")),
  estilo: v.optional(v.unknown()),
});
