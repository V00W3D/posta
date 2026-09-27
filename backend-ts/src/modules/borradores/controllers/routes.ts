// TYPE: Functional
// ROLE: Rutas finas de borradores: validan con contracts y delegan a services sin SQL directo.
// RESPONSIBILITY: Mapear HTTP a servicios (auth, Location, status).
// MAIN OPERATION: borradoresRoutes monta crear/turno/publicar/descartar con Location e idempotencia de publicar.

import { Hono } from "hono";
import { authUser } from "../../../utils/auth.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { BorradorTurnoInput } from "../contracts/borradores.ts";
import { abrirBorrador, sumarTurno, publicarBorrador, descartarBorrador } from "../services/borradores.ts";

export function borradoresRoutes(): Hono {
  const app = new Hono();

  // Abre un borrador con el primer texto; 201 + Location.
  app.post("/borradores", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(BorradorTurnoInput, c);
    const { id, cuerpo } = await abrirBorrador(me.userId, input.texto);
    c.header("Location", `/borradores/${id}`);
    return c.json(cuerpo, 201);
  });

  // Suma un turno; 200 con previa actualizada.
  app.post("/borradores/:id/turno", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(BorradorTurnoInput, c);
    return c.json(await sumarTurno(me.userId, c.req.param("id"), input.texto), 200);
  });

  // Publica el borrador completo; idempotente (republicar devuelve la misma posta); 201 + Location.
  app.post("/borradores/:id/publicar", async (c) => {
    const me = await authUser(c);
    const { posta, location } = await publicarBorrador(me.userId, c.req.param("id"));
    c.header("Location", location);
    return c.json(posta, 201);
  });

  // Descarta el borrador pendiente; 200 {borrador_id, estado}.
  app.delete("/borradores/:id", async (c) => {
    const me = await authUser(c);
    return c.json(await descartarBorrador(me.userId, c.req.param("id")), 200);
  });

  return app;
}
