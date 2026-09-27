// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id (edita la posta propia).
// RESPONSIBILITY: Editar con autoría en el mismo UPDATE (ajena es 404).
// MAIN OPERATION: editarHandler edita la posta propia (la ruta la pone routes.ts).

import type { Context } from "hono";
import * as v from "valibot";
import { usuarioDe } from "../../auth/guard.ts";
import { EditarPostaInput } from "../contracts/editar.ts";
import { editarPosta } from "../services/editar.ts";

// Edita la posta propia (autoría en el mismo UPDATE: ajena es 404).
export async function editarHandler(c: Context): Promise<Response> {
  const me = usuarioDe(c);
  const raw = c.req.valid("json" as never) as v.InferOutput<typeof EditarPostaInput>;
  return c.json(await editarPosta(me.userId, c.req.param("id") as string, raw), 200);
}
