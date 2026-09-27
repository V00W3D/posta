// TYPE: Functional
// ROLE: Endpoint POST /register de auth.
// RESPONSIBILITY: Crear la cuenta (201 {user_id} + Location) delegando a services.
// MAIN OPERATION: registerHandler crea la cuenta sin sesión (la ruta la pone routes.ts).

import type { Context } from "hono";
import * as v from "valibot";
import { RegisterInput } from "../contracts/register.ts";
import { registrar } from "../services/register.ts";

// Crea la cuenta (sin sesión); 201 {user_id} + Location: /admin/users/{id}.
export async function registerHandler(c: Context): Promise<Response> {
  const input = c.req.valid("json" as never) as v.InferOutput<typeof RegisterInput>;
  const userId = await registrar(input);
  c.header("Location", `/admin/users/${userId}`);
  return c.json({ user_id: userId }, 201);
}
