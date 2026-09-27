// TYPE: Contract
// ROLE: Contratos zod espejo de los contracts del Rust (validación + mensajes).
// RESPONSIBILITY: Definir schemas de auth con mensajes rioplatenses.
// DEFINED: RegisterInput, LoginInput y parseBody (400 VALIDATION).

import { z } from "zod";
import { AppError } from "../utils/error.ts";

export const RegisterInput = z.object({
  username: z.string().min(3, "el usuario mide 3 a 30 caracteres").max(30, "el usuario mide 3 a 30 caracteres"),
  email: z.string().email("el email no es válido"),
  password: z.string().min(8, "la clave mide 8 o más caracteres"),
});

export const LoginInput = z.object({
  username: z.string().min(1, "el usuario es obligatorio"),
  password: z.string().min(1, "la clave es obligatoria"),
});

export type RegisterInput = z.infer<typeof RegisterInput>;
export type LoginInput = z.infer<typeof LoginInput>;

// Parsea el body y convierte el fallo en 400 VALIDATION (espejo del 400 automático).
export async function parseBody<T>(schema: z.ZodSchema<T>, c: { req: { json: () => Promise<unknown> } }): Promise<T> {
  let raw: unknown;
  try {
    raw = await c.req.json();
  } catch (e) {
    throw AppError.validation(`json inválido: ${String((e as Error)?.message ?? e)}`);
  }
  const r = schema.safeParse(raw);
  if (!r.success) {
    const detalle = r.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
    throw AppError.validation(detalle);
  }
  return r.data;
}
