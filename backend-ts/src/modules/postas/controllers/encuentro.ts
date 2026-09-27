// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/encuentro (fija encuentro, solo participantes).
// RESPONSIBILITY: Fijar con items date+attribute y constancia en el chat (201).
// MAIN OPERATION: encuentroRoute monta POST /postas/:id/encuentro (201).

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { EncuentroInput } from "../contracts/postas.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { fijarEncuentro } from "../services/postas.ts";

export function encuentroRoute(): Hono {
  const app = new Hono();
  // Fija el encuentro (solo participantes): items date+attribute y constancia en el chat; 201.
  app.post("/postas/:id/encuentro", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(EncuentroInput, c);
    return c.json(await fijarEncuentro(me.userId, c.req.param("id"), input.lugar, input.cuando), 201);
  });
  return app;
}
