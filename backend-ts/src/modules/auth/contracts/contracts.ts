// TYPE: Contract
// ROLE: Contratos valibot espejo de los contracts del Rust (validación + mensajes).
// RESPONSIBILITY: Definir schemas de auth/postas/admin/borradores con mensajes rioplatenses.
// DEFINED: schemas de register/login/verify/recovery/posta/mensaje/encuentro/admin/borrador y parseBody (400 VALIDATION).

import * as v from "valibot";
import { AppError } from "../../../utils/error.ts";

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

export type RegisterInput = v.InferInput<typeof RegisterInput>;
export type LoginInput = v.InferInput<typeof LoginInput>;

// Re-exports de compatibilidad: la fuente de verdad vive en cada módulo.
export {
  CrearPostaInput, EditarPostaInput, PosicionInput, CrearMensajeInput,
  EncuentroInput, ZonaQuery,
} from "../../postas/contracts/postas.ts";
export { CambiarRolInput } from "../../admin/contracts/admin.ts";
export { BorradorTurnoInput } from "../../borradores/contracts/borradores.ts";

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
