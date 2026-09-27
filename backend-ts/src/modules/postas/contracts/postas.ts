// TYPE: Contract
// ROLE: Contratos Valibot de postas: alta, edición, posición, chat, encuentro y zona.
// RESPONSIBILITY: Definir esquemas de postas con mensajes rioplatenses.
// DEFINED: CrearPostaInput, EditarPostaInput, PosicionInput, CrearMensajeInput, EncuentroInput y ZonaQuery.

import * as v from "valibot";

const str = (min: number, max: number, msg: string) =>
  v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

const rango = (min: number, max: number, msg: string) =>
  v.pipe(v.number(), v.minValue(min, msg), v.maxValue(max, msg));

const PostaItemInput = v.object({
  kind: v.string(),
  label: v.optional(v.string()),
  data: v.optional(v.unknown(), {}),
});

export const CrearPostaInput = v.object({
  categoria: v.pipe(v.string(), v.minLength(1, "la categoría es obligatoria")),
  titulo: str(3, 120, "el título mide 3 a 120 caracteres"),
  cuerpo: v.optional(v.pipe(v.string(), v.maxLength(2000, "el cuerpo mide 2000 como máximo"))),
  tag: v.optional(v.string()),
  foto: v.optional(v.pipe(v.string(), v.url("la foto tiene que ser una URL válida"))),
  zone: v.optional(v.string()),
  lat: v.optional(rango(-90, 90, "lat fuera de rango")),
  lng: v.optional(rango(-180, 180, "lng fuera de rango")),
  regla_resolucion: v.optional(v.string()),
  items: v.optional(v.array(PostaItemInput)),
  estilo: v.optional(v.unknown()),
});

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

export const PosicionInput = v.object({
  x: v.pipe(v.number(), v.minValue(-100000), v.maxValue(100000)),
  y: v.pipe(v.number(), v.minValue(-100000), v.maxValue(100000)),
});

export const CrearMensajeInput = v.object({
  cuerpo: str(1, 1000, "el cuerpo mide 1 a 1000 caracteres"),
});

export const EncuentroInput = v.object({
  lugar: str(1, 200, "lugar y cuándo miden 1 a 200 caracteres"),
  cuando: str(1, 200, "lugar y cuándo miden 1 a 200 caracteres"),
});

export const ZonaQuery = v.object({
  lat: rango(-90, 90, "lat fuera de rango"),
  lng: rango(-180, 180, "lng fuera de rango"),
});
