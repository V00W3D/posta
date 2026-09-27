// TYPE: Functional
// ROLE: Endpoints verify de auth (fábricas request/confirm por kind de verificación).
// RESPONSIBILITY: Concentrar la decisión verify por kind/columna sin SQL propio.
// MAIN OPERATION: verifyRequest/verifyConfirm — fábricas que usan los 4 endpoints verify.

import type { Context } from "hono";
import * as v from "valibot";
import { usuarioDe } from "../guard.ts";
import { VerifyRequestInput, VerifyConfirmInput } from "../contracts/verify.ts";
import {
  pedirVerificacion, confirmarVerificacion, type VerifyKind,
} from "../services/verify.ts";

// Pide el código de verificación para el kind dado; 201 {expires_in_secs}.
export const verifyRequest = (kind: VerifyKind) => async (c: Context) => {
  const me = usuarioDe(c);
  const input = c.req.valid("json" as never) as v.InferOutput<typeof VerifyRequestInput>;
  const secs = await pedirVerificacion(me.userId, kind, input.value);
  return c.json({ expires_in_secs: secs }, 201);
};

// Confirma el código: 200 {verified:true}, 401 si no coincide, 429 al 5to fallo.
export const verifyConfirm = (kind: VerifyKind, columna: "vemail" | "vphone") => async (c: Context) => {
  const me = usuarioDe(c);
  const input = c.req.valid("json" as never) as v.InferOutput<typeof VerifyConfirmInput>;
  await confirmarVerificacion(me.userId, kind, columna, input.code);
  return c.json({ verified: true }, 200);
};
