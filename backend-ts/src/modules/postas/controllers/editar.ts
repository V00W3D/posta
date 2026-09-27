// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id (edita la posta propia).
// RESPONSIBILITY: Editar con autoría en el mismo UPDATE (ajena es 404).
// MAIN OPERATION: editarHandler edita la posta propia (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { EditarPostaInput } from "../contracts/editar.ts";
import { parseBody } from "../../../utils/valibot.ts";
import { editarPosta } from "../services/editar.ts";

// Edita la posta propia (autoría en el mismo UPDATE: ajena es 404).
export async function editarHandler(c: Context): Promise<Response> {
  const me = await authUser(c);
  const raw = await parseBody(EditarPostaInput, c);
  return c.json(await editarPosta(me.userId, c.req.param("id") as string, raw), 200);
}
