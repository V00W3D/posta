// TYPE: Functional
// ROLE: Ayudas compartidas de los endpoints de auth (fábricas verify request/confirm).
// RESPONSIBILITY: Concentrar la decisión verify por kind/columna sin SQL ni HTTP propio.
// MAIN OPERATION: No aplica (solo fábricas usadas por los endpoints verify).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import {
  VerifyRequestInput, VerifyConfirmInput, parseBody,
} from "../contracts/contracts.ts";
import {
  pedirVerificacion, confirmarVerificacion, type VerifyKind,
} from "../services/auth.ts";

// Pide el código de verificación para el kind dado; 201 {expires_in_secs}.
export const verifyRequest = (kind: VerifyKind) => async (c: Context) => {
  const me = await authUser(c);
  const input = await parseBody(VerifyRequestInput, c);
  const secs = await pedirVerificacion(me.userId, kind, input.value);
  return c.json({ expires_in_secs: secs }, 201);
};

// Confirma el código: 200 {verified:true}, 401 si no coincide, 429 al 5to fallo.
export const verifyConfirm = (kind: VerifyKind, columna: "vemail" | "vphone") => async (c: Context) => {
  const me = await authUser(c);
  const input = await parseBody(VerifyConfirmInput, c);
  await confirmarVerificacion(me.userId, kind, columna, input.code);
  return c.json({ verified: true }, 200);
};
