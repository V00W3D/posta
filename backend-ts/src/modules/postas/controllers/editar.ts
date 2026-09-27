// TYPE: Functional
// ROLE: Endpoint PATCH /postas/:id (edita la posta propia).
// RESPONSIBILITY: Editar con autoría en el mismo UPDATE (ajena es 404).
// MAIN OPERATION: editarRoute monta PATCH /postas/:id (200).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { EditarPostaInput } from "../contracts/postas.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { editarPosta } from "../services/postas.ts";

export function editarRoute(): Hono {
  const app = new Hono();
  // Edita la posta propia (autoría en el mismo UPDATE: ajena es 404).
  app.patch("/postas/:id", async (c) => {
    const me = await authUser(c);
    const raw = await parseBody(EditarPostaInput, c);
    return c.json(await editarPosta(me.userId, c.req.param("id"), raw), 200);
  });
  return app;
}
