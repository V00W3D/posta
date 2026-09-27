// TYPE: Contract
// ROLE: Contratos valibot espejo de los contracts del Rust (validación + mensajes).
// RESPONSIBILITY: Definir schemas de auth/postas/admin/borradores con mensajes rioplatenses.
// DEFINED: schemas de register/login/verify/recovery/posta/mensaje/encuentro/admin/borrador y parseBody (400 VALIDATION).

import * as v from "valibot";
import { AppError } from "../../utils/error.ts";

const FUERTE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
const str = (min: number, max: number, msg: string) =>
  v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const RegisterInput = v.object({
  username: str(3, 30, "el usuario mide 3 a 30 caracteres"),
  email: v.pipe(v.string(), v.email("dirección inválida")),
  password: v.pipe(v.string(), v.regex(FUERTE, "la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial")),
  first_name: str(1, 100, "el nombre mide 1 a 100 caracteres"),
  middle_names: v.optional(v.pipe(v.array(v.string()), v.maxLength(10, "como mucho 10 segundos nombres")), []),
  last_names: v.pipe(v.array(v.string()), v.minLength(1, "de 1 a 10 apellidos"), v.maxLength(10, "de 1 a 10 apellidos")),
  phone: v.optional(v.pipe(
    v.string(),
    v.minLength(7, "el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis"),
    v.maxLength(20, "el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis"),
    v.regex(/^[+0-9\- ()]+$/, "el teléfono pide 7 a 20 caracteres con dígitos, +, espacios, guiones o paréntesis"),
  )),
  sex: v.optional(v.picklist(["masculino", "femenino", "otro"], "el sexo vale masculino, femenino u otro")),
});

export const LoginInput = v.object({
  identity: str(1, 320, "la identidad no puede estar vacía"),
  password: v.pipe(v.string(), v.minLength(1, "la clave no puede estar vacía")),
});

export const VerifyRequestInput = v.object({
  value: str(3, 320, "el destino no puede estar vacío"),
});

export const VerifyConfirmInput = v.object({
  code: v.pipe(v.string(), v.length(6, "el código mide 6 dígitos")),
});

export const RecoveryRequestInput = v.object({
  email: v.pipe(v.string(), v.email("dirección inválida")),
});

export const RecoveryResetInput = v.object({
  token: str(1, 128, "el token no puede estar vacío"),
  new_password: v.pipe(v.string(), v.regex(FUERTE, "la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial")),
});

const PostaItemInput = v.object({
  kind: v.string(),
  label: v.optional(v.string()),
  data: v.optional(v.unknown(), {}),
});

const rango = (min: number, max: number, msg: string) =>
  v.pipe(v.number(), v.minValue(min, msg), v.maxValue(max, msg));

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

export const CambiarRolInput = v.object({
  role: v.pipe(v.string(), v.minLength(1, "el rol es obligatorio")),
});

export const BorradorTurnoInput = v.object({
  texto: str(1, 2000, "el texto mide 1 a 2000 caracteres"),
});

export type RegisterInput = v.InferInput<typeof RegisterInput>;
export type LoginInput = v.InferInput<typeof LoginInput>;

// Parsea el body y convierte el fallo en 400 VALIDATION (espejo del 400 automático).
export async function parseBody<S extends v.GenericSchema>(
  schema: S, c: { req: { json: () => Promise<unknown> } },
): Promise<v.InferOutput<S>> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch (e) {
    throw AppError.validation(`json inválido: ${String((e as Error)?.message ?? e)}`);
  }
  const r = v.safeParse(schema, raw);
  if (!r.success) {
    const detalle = r.issues.map((i) => {
      const path = (i.path ?? []).map((p) => String((p as { key?: unknown }).key ?? "")).filter(Boolean).join(".") || "body";
      return `${path}: ${i.message}`;
    }).join("; ");
    throw AppError.validation(detalle);
  }
  return r.output;
}

/** Normaliza el register como el Rust (recorta, email en minúsculas, listas limpias). */
export function normalizarRegister(val: RegisterInput): RegisterInput {
  const limpio = (s: string) => s.trim();
  return {
    ...val,
    username: limpio(val.username),
    email: val.email.trim().toLowerCase(),
    first_name: limpio(val.first_name),
    middle_names: (val.middle_names ?? []).map(limpio).filter(Boolean),
    last_names: val.last_names.map(limpio).filter(Boolean),
    phone: val.phone?.trim() ? val.phone.trim() : undefined,
  };
}
