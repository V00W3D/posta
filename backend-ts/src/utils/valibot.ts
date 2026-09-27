// TYPE: Contract
// ROLE: Base valibot compartida por los contratos de todos los módulos.
// RESPONSIBILITY: Definir FUERTE, str, rango y parseBody (400 VALIDATION).
// DEFINED: FUERTE, str, rango y parseBody.

import * as v from "valibot";
import { AppError } from "./error.ts";

export const FUERTE = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;
export const str = (min: number, max: number, msg: string) =>
  v.pipe(v.string(), v.minLength(min, msg), v.maxLength(max, msg));

export const rango = (min: number, max: number, msg: string) =>
  v.pipe(v.number(), v.minValue(min, msg), v.maxValue(max, msg));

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
