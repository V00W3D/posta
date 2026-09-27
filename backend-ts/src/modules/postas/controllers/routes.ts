// TYPE: Functional
// ROLE: Rutas finas de postas: validan con contracts y delegan a services sin SQL directo.
// RESPONSIBILITY: Mapear HTTP a servicios (auth, idempotencia, headers, status).
// MAIN OPERATION: postasRoutes monta las 15 rutas (el vivo queda en tablero.ts).

import { Hono } from "hono";
import { safeParse as safeParseZona } from "valibot";
import { AppError } from "../../../utils/error.ts";
import { authUser } from "../../../utils/auth.ts";
import {
  CrearPostaInput, EditarPostaInput, PosicionInput, CrearMensajeInput,
  EncuentroInput, ZonaQuery,
} from "../contracts/postas.ts";
import { parseBody } from "../../auth/contracts/contracts.ts";
import { claveIdempotente, idemBuscar, idemGuardar } from "../services/dominio.ts";
import {
  listarPostas, verPosta, publicarPosta, editarPosta, moverPosta, resolverPosta,
  reservarPosta, borrarPosta, listarMensajes, crearMensaje, fijarEncuentro,
  listarCategorias, verPlantilla, listarZonas, verificarZona,
} from "../services/postas.ts";

export function postasRoutes(): Hono {
  const app = new Hono();

  // Cartelera activa con paginado en headers (limit default 100 máx 200, offset default 0).
  app.get("/postas", async (c) => {
    const { filas, total } = await listarPostas(c.req.query("limit"), c.req.query("offset"));
    const limit = Math.min(200, Math.max(1, Number(c.req.query("limit") ?? 100) || 100));
    const offset = Math.max(0, Number(c.req.query("offset") ?? 0) || 0);
    c.header("X-Total-Count", String(total));
    c.header("X-Has-More", String(offset + limit < Number(total)));
    return c.json(filas, 200);
  });

  // Detalle público (vigente aunque resuelta); 404 sin oráculo.
  app.get("/postas/:id", async (c) => {
    return c.json(await verPosta(c.req.param("id")), 200);
  });

  // Publica una posta (autor = token). Idempotency-Key uuid v4 opcional reusa el 201.
  app.post("/postas", async (c) => {
    const me = await authUser(c);
    const key = claveIdempotente(c.req.header("Idempotency-Key"));
    if (key) {
      const previa = idemBuscar(me.userId, key);
      if (previa) {
        c.header("Location", previa.location);
        c.header("Content-Type", "application/json");
        return c.body(previa.cuerpo, 201);
      }
    }
    const raw = await parseBody(CrearPostaInput, c);
    const { out, cuerpo, location } = await publicarPosta(me.userId, raw as Parameters<typeof publicarPosta>[1]);
    if (key) idemGuardar(me.userId, key, cuerpo, location);
    c.header("Location", location);
    return c.json(out, 201);
  });

  // Edita la posta propia (autoría en el mismo UPDATE: ajena es 404).
  app.patch("/postas/:id", async (c) => {
    const me = await authUser(c);
    const raw = await parseBody(EditarPostaInput, c);
    return c.json(await editarPosta(me.userId, c.req.param("id"), raw), 200);
  });

  // Mueve el papelito propio; ajena es 403 (se ve la fila, se niega la acción).
  app.patch("/postas/:id/posicion", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(PosicionInput, c);
    return c.json(await moverPosta(me.userId, c.req.param("id"), input.x, input.y), 200);
  });

  // Marca la posta propia como resuelta (expira se cierra sola: 400).
  app.patch("/postas/:id/resolver", async (c) => {
    const me = await authUser(c);
    return c.json(await resolverPosta(me.userId, c.req.param("id")), 200);
  });

  // Reserva una posta claim ajena (24h); autor/resuelta/no-claim es 400, ocupada es 409.
  app.patch("/postas/:id/reservar", async (c) => {
    const me = await authUser(c);
    return c.json(await reservarPosta(me.userId, c.req.param("id")), 200);
  });

  // Archiva la posta propia (baja lógica); 204 sin cuerpo.
  app.delete("/postas/:id", async (c) => {
    const me = await authUser(c);
    await borrarPosta(me.userId, c.req.param("id"));
    return c.body(null, 204);
  });

  // Chat: lista (200) y publica (201 {mensaje,detecciones}); ambos exigen sesión.
  app.get("/postas/:id/mensajes", async (c) => {
    await authUser(c);
    return c.json(await listarMensajes(c.req.param("id")), 200);
  });
  app.post("/postas/:id/mensajes", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(CrearMensajeInput, c);
    const { mensaje, detecciones } = await crearMensaje(me.userId, c.req.param("id"), input.cuerpo);
    return c.json({ mensaje, detecciones }, 201);
  });

  // Fija el encuentro (solo participantes): items date+attribute y constancia en el chat; 201.
  app.post("/postas/:id/encuentro", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(EncuentroInput, c);
    return c.json(await fijarEncuentro(me.userId, c.req.param("id"), input.lugar, input.cuando), 201);
  });

  // Catálogos públicos.
  app.get("/categorias", async (c) => {
    return c.json(await listarCategorias(), 200);
  });
  app.get("/plantillas/:categoria", async (c) => {
    return c.json(await verPlantilla(c.req.param("categoria")), 200);
  });
  app.get("/zonas", async (c) => {
    return c.json(await listarZonas(), 200);
  });

  // Verifica un punto contra los polígonos publicados.
  app.get("/zona/verificar", async (c) => {
    const q = c.req.query();
    const lat = Number(q["lat"]);
    const lng = Number(q["lng"]);
    const v = safeParseZona(ZonaQuery, { lat, lng });
    if (!v.success) {
      throw AppError.validation(v.issues.map((i) => `${(i.path ?? []).map((p) => String((p as { key?: unknown }).key ?? "")).filter(Boolean).join(".") || "query"}: ${i.message}`).join("; "));
    }
    return c.json(await verificarZona(v.output.lat, v.output.lng), 200);
  });

  return app;
}
