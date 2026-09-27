// TYPE: Functional
// ROLE: Endpoints de postas espejo del Rust: feed, detalle, alta, editar, posicion, resolver, reservar, borrar, mensajes, encuentro, catálogos y zona.
// RESPONSIBILITY: Validar contratos, aplicar reglas de autoría atómica y difundir eventos al tablero vivo.
// MAIN OPERATION: postasRoutes monta las 15 rutas (el vivo queda en tablero.ts).

import { Hono } from "hono";
import { query, queryOpt, queryOne, execute } from "../../utils/db.ts";
import { AppError } from "../../utils/error.ts";
import { authUser } from "../../utils/auth.ts";
import { difundir } from "../../tablero.ts";
import {
  CrearPostaInput, EditarPostaInput, PosicionInput, CrearMensajeInput,
  EncuentroInput, ZonaQuery, parseBody,
} from "../auth/contracts.ts";
import { leerMensaje, contiene, claveIdempotente, idemBuscar, idemGuardar } from "./dominio.ts";
import { safeParse as safeParseZona } from "valibot";
import { COLUMNAS, POSTA_DETALLE, type PostaRow, postaJson, crearPosta, esUuid, usernameDe } from "./store.ts";
import { normalizarEstilo } from "./dominio.ts";
import { log } from "../../utils/db.ts";

export function postasRoutes(): Hono {
  const app = new Hono();

  // Cartelera activa con paginado en headers (limit default 100 máx 200, offset default 0).
  app.get("/postas", async (c) => {
    const limit = Math.min(200, Math.max(1, Number(c.req.query("limit") ?? 100) || 100));
    const offset = Math.max(0, Number(c.req.query("offset") ?? 0) || 0);
    const filas = await query<PostaRow>(
      `SELECT ${COLUMNAS} FROM v_postas_activas ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, offset],
    );
    const total = (await queryOne<{ total: string }>(`SELECT COUNT(*) AS total FROM v_postas_activas`, [])).total;
    c.header("X-Total-Count", String(total));
    c.header("X-Has-More", String(offset + limit < Number(total)));
    return c.json(filas.map((r) => postaJson(r)), 200);
  });

  // Detalle público (vigente aunque resuelta); 404 sin oráculo.
  app.get("/postas/:id", async (c) => {
    const id = c.req.param("id");
    if (!esUuid(id)) throw AppError.notFound();
    const r = await queryOpt<PostaRow>(
      `${POSTA_DETALLE}
       WHERE p.id = $1 AND p.deleted = FALSE AND (p.expires_at IS NULL OR p.expires_at > now())`, [id],
    );
    if (!r) throw AppError.notFound();
    const items = await query(`SELECT kind, label, data::TEXT AS data, position FROM posta_items WHERE posta_id = $1 ORDER BY position`, [id]);
    return c.json(postaJson(r, items.map((it) => ({ ...it, data: JSON.parse((it as { data: string }).data) }))), 200);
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
    const out = await crearPosta(me.userId, raw as Parameters<typeof crearPosta>[1]);
    const cuerpo = JSON.stringify(out);
    const location = `/postas/${out["id"]}`;
    if (key) idemGuardar(me.userId, key, cuerpo, location);
    c.header("Location", location);
    return c.json(out, 201);
  });

  // Edita la posta propia (autoría en el mismo UPDATE: ajena es 404).
  app.patch("/postas/:id", async (c) => {
    const me = await authUser(c);
    const id = c.req.param("id");
    if (!esUuid(id)) throw AppError.notFound();
    const raw = await parseBody(EditarPostaInput, c);
    const keys = ["categoria", "titulo", "cuerpo", "tag", "foto", "zone", "lat", "lng", "estilo"] as const;
    if (keys.every((k) => raw[k] === undefined)) throw AppError.validation("nada para editar");
    if ((raw.lat != null) !== (raw.lng != null)) throw AppError.validation("lat y lng van juntos o no van");
    let categoriaId: string | null = null;
    if (raw.categoria !== undefined) {
      const cat = await queryOpt<{ id: string }>(`SELECT id FROM categorias WHERE slug = $1 AND active = TRUE`, [raw.categoria.trim()]);
      if (!cat) throw AppError.validation("categoría desconocida");
      categoriaId = cat.id;
    }
    const estiloTxt = raw.estilo === undefined ? null : JSON.stringify(normalizarEstilo(raw.estilo));
    const tocadas = await execute(
      `UPDATE postas SET categoria_id = COALESCE($3, categoria_id), titulo = COALESCE($4, titulo), cuerpo = COALESCE($5, cuerpo), tag = COALESCE($6, tag), foto = COALESCE($7, foto), zone = COALESCE($8, zone), lat = COALESCE($9, lat), lng = COALESCE($10, lng), estilo = COALESCE(($11::TEXT)::JSONB, estilo) WHERE id = $1 AND author_id = $2 AND deleted = FALSE`,
      [id, me.userId, categoriaId, raw.titulo?.trim() ?? null, raw.cuerpo?.trim() ?? null, raw.tag?.trim() || null, raw.foto?.trim() || null, raw.zone?.trim() || null, raw.lat ?? null, raw.lng ?? null, estiloTxt],
    );
    if (tocadas === 0) throw AppError.notFound();
    log("info", "posta editada", { postaId: id });
    const r = await queryOpt<PostaRow>(
      `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
    );
    if (!r) throw AppError.notFound();
    return c.json(postaJson(r), 200);
  });

  // Mueve el papelito propio; ajena es 403 (se ve la fila, se niega la acción).
  app.patch("/postas/:id/posicion", async (c) => {
    const me = await authUser(c);
    const id = c.req.param("id");
    if (!esUuid(id)) throw AppError.notFound();
    const input = await parseBody(PosicionInput, c);
    const r = await queryOpt<{ author_id: string; author_username: string }>(
      `SELECT p.author_id, u.username AS author_username FROM postas p JOIN users u ON u.id = p.author_id WHERE p.id = $1 AND p.deleted = FALSE`, [id],
    );
    if (!r) throw AppError.notFound();
    if (r.author_id !== me.userId) throw AppError.forbidden();
    const tocadas = await execute(
      `UPDATE postas SET pos_x = $2, pos_y = $3 WHERE id = $1 AND author_id = $4 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`,
      [id, input.x, input.y, me.userId],
    );
    if (tocadas === 0) throw AppError.notFound();
    log("info", "papelito movido", { postaId: id });
    difundir("movida", { id, x: input.x, y: input.y, actor: r.author_username });
    const out = await queryOpt<PostaRow>(
      `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
    );
    if (!out) throw AppError.notFound();
    return c.json(postaJson(out), 200);
  });

  // Marca la posta propia como resuelta (expira se cierra sola: 400).
  app.patch("/postas/:id/resolver", async (c) => {
    const me = await authUser(c);
    const id = c.req.param("id");
    if (!esUuid(id)) throw AppError.notFound();
    const est = await queryOpt<{ regla_resolucion: string; resolved: boolean }>(
      `SELECT regla_resolucion, resolved FROM postas WHERE id = $1 AND author_id = $2 AND deleted = FALSE`, [id, me.userId],
    );
    if (!est) throw AppError.notFound();
    if (est.resolved) {
      const r = await queryOpt<PostaRow>(
        `SELECT p.id, p.author_id, u.username AS author_username, c.slug AS categoria, p.titulo, p.cuerpo, p.tag, p.foto, p.lat, p.lng, p.zone, p.pos_x, p.pos_y, p.regla_resolucion, p.resolved, (p.reservada_por IS NOT NULL AND p.reservada_at > now() - interval '24 hours') AS reservada, p.estilo::TEXT AS estilo, p.created_at, p.expires_at
         FROM postas p JOIN users u ON u.id = p.author_id JOIN categorias c ON c.id = p.categoria_id WHERE p.id = $1 AND p.deleted = FALSE`, [id],
      );
      if (!r) throw AppError.notFound();
      return c.json(postaJson(r), 200);
    }
    if (est.regla_resolucion === "expira") throw AppError.validation("la regla expira se cierra sola, no se marca");
    await execute(
      `UPDATE postas SET resolved = TRUE, resolved_by = $2 WHERE id = $1 AND author_id = $2 AND deleted = FALSE AND resolved = FALSE AND (expires_at IS NULL OR expires_at > now())`,
      [id, me.userId],
    );
    difundir("resuelta", { id, actor: await usernameDe(me.userId) });
    const r = await queryOpt<PostaRow>(
      `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
    );
    if (!r) throw AppError.notFound();
    return c.json(postaJson(r), 200);
  });

  // Reserva una posta claim ajena (24h); autor/resuelta/no-claim es 400, ocupada es 409.
  app.patch("/postas/:id/reservar", async (c) => {
    const me = await authUser(c);
    const id = c.req.param("id");
    if (!esUuid(id)) throw AppError.notFound();
    const est = await queryOpt<{ author_id: string; reservada_por: string | null; reservada_at: string | null; resolved: boolean; regla_resolucion: string }>(
      `SELECT author_id, reservada_por, reservada_at, resolved, regla_resolucion FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`, [id],
    );
    if (!est) throw AppError.notFound();
    if (est.author_id === me.userId) throw AppError.validation("el autor no reserva, confirma con resolver");
    if (est.resolved) throw AppError.validation("la posta ya está resuelta");
    if (est.regla_resolucion !== "claim") throw AppError.validation("solo las postas claim se reservan");
    const vigente = est.reservada_por && est.reservada_at && Date.now() - new Date(est.reservada_at).getTime() < 24 * 3600 * 1000;
    if (vigente) throw AppError.conflict("la posta ya está reservada");
    const tocadas = await execute(
      `UPDATE postas SET reservada_por = $2, reservada_at = now() WHERE id = $1 AND deleted = FALSE AND resolved = FALSE AND (expires_at IS NULL OR expires_at > now()) AND (reservada_por IS NULL OR reservada_at <= now() - interval '24 hours')`,
      [id, me.userId],
    );
    if (tocadas === 0) throw AppError.conflict("la posta ya está reservada");
    log("info", "posta reservada", { postaId: id });
    const r = await queryOpt<PostaRow>(
      `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
    );
    if (!r) throw AppError.notFound();
    return c.json(postaJson(r), 200);
  });

  // Archiva la posta propia (baja lógica); 204 sin cuerpo.
  app.delete("/postas/:id", async (c) => {
    const me = await authUser(c);
    const id = c.req.param("id");
    if (!esUuid(id)) throw AppError.notFound();
    const tocadas = await execute(
      `UPDATE postas SET deleted = TRUE, deleted_at = now() WHERE id = $1 AND author_id = $2 AND deleted = FALSE`, [id, me.userId],
    );
    if (tocadas === 0) throw AppError.notFound();
    log("info", "posta borrada", { postaId: id });
    difundir("borrada", { id, actor: await usernameDe(me.userId) });
    return c.body(null, 204);
  });

  // Chat: lista (200) y publica (201 {mensaje,detecciones}); ambos exigen sesión.
  app.get("/postas/:id/mensajes", async (c) => {
    await authUser(c);
    const id = c.req.param("id");
    if (!esUuid(id)) throw AppError.notFound();
    const vis = await queryOpt<{ id: string }>(`SELECT id FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`, [id]);
    if (!vis) throw AppError.notFound();
    const msgs = await query(`SELECT id, author_id, cuerpo, created_at FROM posta_mensajes WHERE posta_id = $1 ORDER BY created_at ASC, id ASC`, [id]);
    return c.json(msgs, 200);
  });
  app.post("/postas/:id/mensajes", async (c) => {
    const me = await authUser(c);
    const id = c.req.param("id");
    if (!esUuid(id)) throw AppError.notFound();
    const input = await parseBody(CrearMensajeInput, c);
    const vis = await queryOpt<{ id: string }>(`SELECT id FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`, [id]);
    if (!vis) throw AppError.notFound();
    const cuerpo = input.cuerpo.trim();
    if (!cuerpo || [...cuerpo].length > 1000) throw AppError.validation("el cuerpo mide 1 a 1000 caracteres");
    const msg = await queryOne(`INSERT INTO posta_mensajes (posta_id, author_id, cuerpo) VALUES ($1,$2,$3) RETURNING id, author_id, cuerpo, created_at`, [id, me.userId, cuerpo]);
    return c.json({ mensaje: msg, detecciones: leerMensaje(cuerpo) }, 201);
  });

  // Fija el encuentro (solo participantes): items date+attribute y constancia en el chat; 201.
  app.post("/postas/:id/encuentro", async (c) => {
    const me = await authUser(c);
    const id = c.req.param("id");
    if (!esUuid(id)) throw AppError.notFound();
    const input = await parseBody(EncuentroInput, c);
    const lugar = input.lugar.trim();
    const cuando = input.cuando.trim();
    if (!lugar || [...lugar].length > 200 || !cuando || [...cuando].length > 200) {
      throw AppError.validation("lugar y cuándo miden 1 a 200 caracteres");
    }
    const autor = await queryOpt<{ author_id: string }>(`SELECT author_id FROM postas WHERE id = $1 AND deleted = FALSE`, [id]);
    if (!autor) throw AppError.notFound();
    const participo = autor.author_id === me.userId
      || (await queryOpt<{ id: string }>(`SELECT id FROM posta_mensajes WHERE posta_id = $1 AND author_id = $2 LIMIT 1`, [id, me.userId])) !== null;
    if (!participo) throw AppError.notFound();
    const max = await queryOne<{ m: string }>(`SELECT COALESCE(MAX(position), 0) AS m FROM posta_items WHERE posta_id = $1`, [id]);
    const pos = Number(max.m) + 1;
    await execute(
      `INSERT INTO posta_items (posta_id, kind, label, data, position) VALUES ($1,'date','encuentro',($2::TEXT)::JSONB,$3), ($1,'attribute','lugar',($4::TEXT)::JSONB,$5)`,
      [id, JSON.stringify({ start: cuando }), pos, JSON.stringify({ key: "lugar_encuentro", value: lugar }), pos + 1],
    );
    const msg = await queryOne(
      `INSERT INTO posta_mensajes (posta_id, author_id, cuerpo) VALUES ($1,$2,$3) RETURNING id, author_id, cuerpo, created_at`,
      [id, me.userId, `encuentro fijado: ${lugar} — ${cuando}`],
    );
    return c.json(msg, 201);
  });

  // Catálogos públicos.
  app.get("/categorias", async (c) => {
    const filas = await query(`SELECT slug, label_es, accent_hex FROM categorias WHERE active = TRUE ORDER BY sort_order, slug`, []);
    return c.json(filas, 200);
  });
  app.get("/plantillas/:categoria", async (c) => {
    const slug = c.req.param("categoria");
    const r = await queryOpt<{ categoria: string; esquema: string }>(
      `SELECT c.slug AS categoria, pl.esquema::TEXT AS esquema FROM plantillas pl JOIN categorias c ON c.id = pl.categoria_id WHERE c.slug = $1`, [slug],
    );
    if (!r) throw AppError.notFound();
    return c.json({ categoria: r.categoria, esquema: JSON.parse(r.esquema) }, 200);
  });
  app.get("/zonas", async (c) => {
    const filas = await query(`SELECT code, name, country FROM zones ORDER BY code`, []);
    return c.json(filas, 200);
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
    const bounds = await query<{ name: string; code: string; country: string; boundary: string }>(
      `SELECT name, code, country, boundary::TEXT AS boundary FROM zones WHERE boundary IS NOT NULL`, [],
    );
    for (const b of bounds) {
      let poly: unknown = null;
      try {
        poly = JSON.parse(b.boundary);
      } catch {
        continue;
      }
      if (contiene(poly, v.output.lat, v.output.lng)) {
        return c.json({ dentro: true, zona: b.name, code: b.code, country: b.country }, 200);
      }
    }
    return c.json({ dentro: false, zona: null, code: null, country: null }, 200);
  });

  return app;
}
