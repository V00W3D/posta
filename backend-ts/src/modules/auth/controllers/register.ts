// TYPE: Functional
// ROLE: Endpoint POST /register de auth.
// RESPONSIBILITY: Crear la cuenta (201 {user_id} + Location) delegando a services.
// MAIN OPERATION: registerRoute monta POST /register con parseBody(RegisterInput).

import { Hono } from "hono";
import { parseBody } from "../../../utils/valibot.ts";
import { RegisterInput } from "../contracts/register.ts";
import { registrar } from "../services/register.ts";

export function registerRoute(): Hono {
  const app = new Hono();
  // Crea la cuenta (sin sesión); 201 {user_id} + Location: /admin/users/{id}.
  app.post("/register", async (c) => {
    const input = await parseBody(RegisterInput, c);
    const userId = await registrar(input);
    c.header("Location", `/admin/users/${userId}`);
    return c.json({ user_id: userId }, 201);
  });
  return app;
}
