// TYPE: Functional
// ROLE: Operaciones de postas: cartelera, detalle, edición, posición, resolver, reservar, chat y catálogos.
// RESPONSIBILITY: Lógica de negocio + Drizzle/SQL sin nada de HTTP; devuelve datos o lanza AppError.
// MAIN OPERATION: listar/ver/publicar/editar/mover/resolver/reservar/borrar, mensajes, encuentro, catálogos y verificarZona.

import { query, queryOpt, queryOne, execute, log } from "../../../utils/db.ts";
import { AppError } from "../../../utils/error.ts";
import { difundir } from "../../../tablero.ts";
import { leerMensaje, contiene } from "./dominio.ts";
import { COLUMNAS, POSTA_DETALLE, type PostaRow, postaJson, crearPosta, esUuid, usernameDe } from "./store.ts";
import { normalizarEstilo } from "./dominio.ts";

export { esUuid };

// Cartelera activa con paginado (limit default 100 máx 200, offset default 0).
export async function listarPostas(limitRaw: string | undefined, offsetRaw: string | undefined): Promise<{ filas: Record<string, unknown>[]; total: string }> {
  const limit = Math.min(200, Math.max(1, Number(limitRaw ?? 100) || 100));
  const offset = Math.max(0, Number(offsetRaw ?? 0) || 0);
  const filas = await query<PostaRow>(
    `SELECT ${COLUMNAS} FROM v_postas_activas ORDER BY created_at DESC LIMIT $1 OFFSET $2`, [limit, offset],
  );
  const total = (await queryOne<{ total: string }>(`SELECT COUNT(*) AS total FROM v_postas_activas`, [])).total;
  return { filas: filas.map((r) => postaJson(r)), total };
}

// Detalle público (vigente aunque resuelta); 404 sin oráculo.
export async function verPosta(id: string): Promise<Record<string, unknown>> {
  if (!esUuid(id)) throw AppError.notFound();
  const r = await queryOpt<PostaRow>(
    `${POSTA_DETALLE}
     WHERE p.id = $1 AND p.deleted = FALSE AND (p.expires_at IS NULL OR p.expires_at > now())`, [id],
  );
  if (!r) throw AppError.notFound();
  const items = await query(`SELECT kind, label, data::TEXT AS data, position FROM posta_items WHERE posta_id = $1 ORDER BY position`, [id]);
  return postaJson(r, items.map((it) => ({ ...it, data: JSON.parse((it as { data: string }).data) })));
}

// Publica una posta (autor dado). Devuelve la posta, el cuerpo serializado y el Location.
export async function publicarPosta(userId: string, raw: Parameters<typeof crearPosta>[1]): Promise<{ out: Record<string, unknown>; cuerpo: string; location: string }> {
  const out = await crearPosta(userId, raw as Parameters<typeof crearPosta>[1]);
  const cuerpo = JSON.stringify(out);
  return { out, cuerpo, location: `/postas/${out["id"]}` };
}

// Edita la posta propia (autoría en el mismo UPDATE: ajena es 404).
export async function editarPosta(userId: string, id: string, raw: {
  categoria?: string; titulo?: string; cuerpo?: string; tag?: string | null; foto?: string | null;
  zone?: string | null; lat?: number | null; lng?: number | null; estilo?: unknown;
}): Promise<Record<string, unknown>> {
  if (!esUuid(id)) throw AppError.notFound();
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
    [id, userId, categoriaId, raw.titulo?.trim() ?? null, raw.cuerpo?.trim() ?? null, raw.tag?.trim() || null, raw.foto?.trim() || null, raw.zone?.trim() || null, raw.lat ?? null, raw.lng ?? null, estiloTxt],
  );
  if (tocadas === 0) throw AppError.notFound();
  log("info", "posta editada", { postaId: id });
  const r = await queryOpt<PostaRow>(
    `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
  );
  if (!r) throw AppError.notFound();
  return postaJson(r);
}

// Mueve el papelito propio; ajena es 403 (se ve la fila, se niega la acción).
export async function moverPosta(userId: string, id: string, x: number, y: number): Promise<Record<string, unknown>> {
  if (!esUuid(id)) throw AppError.notFound();
  const r = await queryOpt<{ author_id: string; author_username: string }>(
    `SELECT p.author_id, u.username AS author_username FROM postas p JOIN users u ON u.id = p.author_id WHERE p.id = $1 AND p.deleted = FALSE`, [id],
  );
  if (!r) throw AppError.notFound();
  if (r.author_id !== userId) throw AppError.forbidden();
  const tocadas = await execute(
    `UPDATE postas SET pos_x = $2, pos_y = $3 WHERE id = $1 AND author_id = $4 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`,
    [id, x, y, userId],
  );
  if (tocadas === 0) throw AppError.notFound();
  log("info", "papelito movido", { postaId: id });
  difundir("movida", { id, x, y, actor: r.author_username });
  const out = await queryOpt<PostaRow>(
    `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
  );
  if (!out) throw AppError.notFound();
  return postaJson(out);
}

// Marca la posta propia como resuelta (expira se cierra sola: 400).
export async function resolverPosta(userId: string, id: string): Promise<Record<string, unknown>> {
  if (!esUuid(id)) throw AppError.notFound();
  const est = await queryOpt<{ regla_resolucion: string; resolved: boolean }>(
    `SELECT regla_resolucion, resolved FROM postas WHERE id = $1 AND author_id = $2 AND deleted = FALSE`, [id, userId],
  );
  if (!est) throw AppError.notFound();
  if (est.resolved) {
    const r = await queryOpt<PostaRow>(
      `SELECT p.id, p.author_id, u.username AS author_username, c.slug AS categoria, p.titulo, p.cuerpo, p.tag, p.foto, p.lat, p.lng, p.zone, p.pos_x, p.pos_y, p.regla_resolucion, p.resolved, (p.reservada_por IS NOT NULL AND p.reservada_at > now() - interval '24 hours') AS reservada, p.estilo::TEXT AS estilo, p.created_at, p.expires_at
       FROM postas p JOIN users u ON u.id = p.author_id JOIN categorias c ON c.id = p.categoria_id WHERE p.id = $1 AND p.deleted = FALSE`, [id],
    );
    if (!r) throw AppError.notFound();
    return postaJson(r);
  }
  if (est.regla_resolucion === "expira") throw AppError.validation("la regla expira se cierra sola, no se marca");
  await execute(
    `UPDATE postas SET resolved = TRUE, resolved_by = $2 WHERE id = $1 AND author_id = $2 AND deleted = FALSE AND resolved = FALSE AND (expires_at IS NULL OR expires_at > now())`,
    [id, userId],
  );
  difundir("resuelta", { id, actor: await usernameDe(userId) });
  const r = await queryOpt<PostaRow>(
    `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
  );
  if (!r) throw AppError.notFound();
  return postaJson(r);
}

// Reserva una posta claim ajena (24h); autor/resuelta/no-claim es 400, ocupada es 409.
export async function reservarPosta(userId: string, id: string): Promise<Record<string, unknown>> {
  if (!esUuid(id)) throw AppError.notFound();
  const est = await queryOpt<{ author_id: string; reservada_por: string | null; reservada_at: string | null; resolved: boolean; regla_resolucion: string }>(
    `SELECT author_id, reservada_por, reservada_at, resolved, regla_resolucion FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`, [id],
  );
  if (!est) throw AppError.notFound();
  if (est.author_id === userId) throw AppError.validation("el autor no reserva, confirma con resolver");
  if (est.resolved) throw AppError.validation("la posta ya está resuelta");
  if (est.regla_resolucion !== "claim") throw AppError.validation("solo las postas claim se reservan");
  const vigente = est.reservada_por && est.reservada_at && Date.now() - new Date(est.reservada_at).getTime() < 24 * 3600 * 1000;
  if (vigente) throw AppError.conflict("la posta ya está reservada");
  const tocadas = await execute(
    `UPDATE postas SET reservada_por = $2, reservada_at = now() WHERE id = $1 AND deleted = FALSE AND resolved = FALSE AND (expires_at IS NULL OR expires_at > now()) AND (reservada_por IS NULL OR reservada_at <= now() - interval '24 hours')`,
    [id, userId],
  );
  if (tocadas === 0) throw AppError.conflict("la posta ya está reservada");
  log("info", "posta reservada", { postaId: id });
  const r = await queryOpt<PostaRow>(
    `${POSTA_DETALLE} WHERE p.id = $1 AND p.deleted = FALSE`, [id],
  );
  if (!r) throw AppError.notFound();
  return postaJson(r);
}

// Archiva la posta propia (baja lógica).
export async function borrarPosta(userId: string, id: string): Promise<void> {
  if (!esUuid(id)) throw AppError.notFound();
  const tocadas = await execute(
    `UPDATE postas SET deleted = TRUE, deleted_at = now() WHERE id = $1 AND author_id = $2 AND deleted = FALSE`, [id, userId],
  );
  if (tocadas === 0) throw AppError.notFound();
  log("info", "posta borrada", { postaId: id });
  difundir("borrada", { id, actor: await usernameDe(userId) });
}

// Chat: lista los mensajes de la posta visible.
export async function listarMensajes(id: string): Promise<Record<string, unknown>[]> {
  if (!esUuid(id)) throw AppError.notFound();
  const vis = await queryOpt<{ id: string }>(`SELECT id FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`, [id]);
  if (!vis) throw AppError.notFound();
  return query(`SELECT id, author_id, cuerpo, created_at FROM posta_mensajes WHERE posta_id = $1 ORDER BY created_at ASC, id ASC`, [id]);
}

// Chat: publica un mensaje con detecciones del lector.
export async function crearMensaje(userId: string, id: string, cuerpoRaw: string): Promise<{ mensaje: Record<string, unknown>; detecciones: ReturnType<typeof leerMensaje> }> {
  if (!esUuid(id)) throw AppError.notFound();
  const vis = await queryOpt<{ id: string }>(`SELECT id FROM postas WHERE id = $1 AND deleted = FALSE AND (expires_at IS NULL OR expires_at > now())`, [id]);
  if (!vis) throw AppError.notFound();
  const cuerpo = cuerpoRaw.trim();
  if (!cuerpo || [...cuerpo].length > 1000) throw AppError.validation("el cuerpo mide 1 a 1000 caracteres");
  const msg = await queryOne(`INSERT INTO posta_mensajes (posta_id, author_id, cuerpo) VALUES ($1,$2,$3) RETURNING id, author_id, cuerpo, created_at`, [id, userId, cuerpo]);
  return { mensaje: msg, detecciones: leerMensaje(cuerpo) };
}

// Fija el encuentro (solo participantes): items date+attribute y constancia en el chat.
export async function fijarEncuentro(userId: string, id: string, lugarRaw: string, cuandoRaw: string): Promise<Record<string, unknown>> {
  if (!esUuid(id)) throw AppError.notFound();
  const lugar = lugarRaw.trim();
  const cuando = cuandoRaw.trim();
  if (!lugar || [...lugar].length > 200 || !cuando || [...cuando].length > 200) {
    throw AppError.validation("lugar y cuándo miden 1 a 200 caracteres");
  }
  const autor = await queryOpt<{ author_id: string }>(`SELECT author_id FROM postas WHERE id = $1 AND deleted = FALSE`, [id]);
  if (!autor) throw AppError.notFound();
  const participo = autor.author_id === userId
    || (await queryOpt<{ id: string }>(`SELECT id FROM posta_mensajes WHERE posta_id = $1 AND author_id = $2 LIMIT 1`, [id, userId])) !== null;
  if (!participo) throw AppError.notFound();
  const max = await queryOne<{ m: string }>(`SELECT COALESCE(MAX(position), 0) AS m FROM posta_items WHERE posta_id = $1`, [id]);
  const pos = Number(max.m) + 1;
  await execute(
    `INSERT INTO posta_items (posta_id, kind, label, data, position) VALUES ($1,'date','encuentro',($2::TEXT)::JSONB,$3), ($1,'attribute','lugar',($4::TEXT)::JSONB,$5)`,
    [id, JSON.stringify({ start: cuando }), pos, JSON.stringify({ key: "lugar_encuentro", value: lugar }), pos + 1],
  );
  return queryOne(
    `INSERT INTO posta_mensajes (posta_id, author_id, cuerpo) VALUES ($1,$2,$3) RETURNING id, author_id, cuerpo, created_at`,
    [id, userId, `encuentro fijado: ${lugar} — ${cuando}`],
  );
}

// Catálogos públicos.
export async function listarCategorias(): Promise<Record<string, unknown>[]> {
  return query(`SELECT slug, label_es, accent_hex FROM categorias WHERE active = TRUE ORDER BY sort_order, slug`, []);
}

export async function verPlantilla(slug: string): Promise<{ categoria: string; esquema: unknown }> {
  const r = await queryOpt<{ categoria: string; esquema: string }>(
    `SELECT c.slug AS categoria, pl.esquema::TEXT AS esquema FROM plantillas pl JOIN categorias c ON c.id = pl.categoria_id WHERE c.slug = $1`, [slug],
  );
  if (!r) throw AppError.notFound();
  return { categoria: r.categoria, esquema: JSON.parse(r.esquema) };
}

export async function listarZonas(): Promise<Record<string, unknown>[]> {
  return query(`SELECT code, name, country FROM zones ORDER BY code`, []);
}

export interface ZonaVerificada {
  dentro: boolean;
  zona: string | null;
  code: string | null;
  country: string | null;
}

// Verifica un punto contra los polígonos publicados.
export async function verificarZona(lat: number, lng: number): Promise<ZonaVerificada> {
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
    if (contiene(poly, lat, lng)) {
      return { dentro: true, zona: b.name, code: b.code, country: b.country };
    }
  }
  return { dentro: false, zona: null, code: null, country: null };
}
