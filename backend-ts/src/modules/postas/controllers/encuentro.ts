// TYPE: Functional
// ROLE: Endpoint POST /postas/:id/encuentro (fija encuentro, solo participantes).
// RESPONSIBILITY: Fijar con items date+attribute y constancia en el chat (201).
// MAIN OPERATION: encuentroHandler fija el encuentro (la ruta la pone routes.ts).

import type { Context } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { EncuentroInput } from "../contracts/mensajes.ts";
import { parseBody } from "../../../utils/valibot.ts";
import { fijarEncuentro } from "../services/mensajes.ts";

// Fija el encuentro (solo participantes): items date+attribute y constancia en el chat; 201.
export async function encuentroHandler(c: Context): Promise<Response> {
  const me = await authUser(c);
  const input = await parseBody(EncuentroInput, c);
  return c.json(await fijarEncuentro(me.userId, c.req.param("id") as string, input.lugar, input.cuando), 201);
}
