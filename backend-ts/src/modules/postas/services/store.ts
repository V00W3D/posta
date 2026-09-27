// TYPE: Functional
// ROLE: Persistencia y núcleo del alta de postas (queries SQL + reglas de negocio sin HTTP).
// RESPONSIBILITY: Mapear filas a feed, validar items/estilo/zona e insertar la posta con eventos.
// MAIN OPERATION: crearPosta valida e inserta (la usan POST /postas y borradores/publicar).

import { query, queryOpt, queryOne, execute, log } from "../../../db.ts";
import { HTTPException } from "hono/http-exception";
import { difundir } from "../../../tablero.ts";
import { decidirZona } from "./zona.ts";
import { normalizarEstilo } from "./estilo.ts";

export const COLUMNAS = "id, author_id, author_username, categoria, titulo, cuerpo, tag, foto, lat, lng, zone, pos_x, pos_y, regla_resolucion, resolved, estilo, created_at, expires_at";

export interface PostaRow {
  id: string;
  author_id: string;
  author_username: string;
  categoria: string;
  titulo: string;
  cuerpo: string;
  tag: string | null;
  foto: string | null;
  lat: number | null;
  lng: number | null;
  zone: string | null;
  pos_x: number | null;
  pos_y: number | null;
  regla_resolucion: string;
  resolved: boolean;
  
  estilo: string;
  created_at: string;
  expires_at: string | null;
}

export const POSTA_DETALLE = `SELECT p.id, p.author_id, u.username AS author_username, c.slug AS categoria, p.titulo, p.cuerpo, p.tag, p.foto, p.lat, p.lng, p.zone, p.pos_x, p.pos_y, p.regla_resolucion, p.resolved, p.estilo::TEXT AS estilo, p.created_at, p.expires_at
  FROM postas p JOIN users u ON u.id = p.author_id JOIN categorias c ON c.id = p.categoria_id`;

export function postaJson(r: PostaRow, items: unknown[] = []): Record<string, unknown> {
  let estilo: unknown = {};
  try {
    estilo = JSON.parse(r.estilo);
  } catch {
    estilo = {};
  }
  return {
    id: r.id, author_id: r.author_id, author_username: r.author_username, categoria: r.categoria,
    titulo: r.titulo, cuerpo: r.cuerpo, tag: r.tag, foto: r.foto, lat: r.lat, lng: r.lng,
    zone: r.zone, pos_x: r.pos_x, pos_y: r.pos_y, regla_resolucion: r.regla_resolucion,
    resolved: r.resolved, estilo, created_at: r.created_at,
    expires_at: r.expires_at, items,
  };
}

export async function usernameDe(userId: string): Promise<string | undefined> {
  const r = await queryOpt<{ username: string }>(`SELECT username FROM users WHERE id = $1 AND deleted = FALSE`, [userId]);
  return r?.username;
}

const ITEM_KINDS = ["location", "date", "url", "image", "attribute"];

export function validarItems(items: Array<{ kind: string; data: unknown }>, esquema: Array<{ kind: string; key: string; required: boolean }>): void {
  for (const it of items) {
    if (!ITEM_KINDS.includes(it.kind)) throw new HTTPException(400, { message: "Datos inválidos: " + (`item kind desconocido: ${it.kind}`) });
    const d = (it.data !== null && typeof it.data === "object" ? it.data : {}) as Record<string, unknown>;
    const ok = it.kind === "attribute"
      ? typeof d["key"] === "string" && (d["key"] as string) !== "" && d["value"] !== undefined
      : it.kind === "location"
        ? typeof d["lat"] === "number" && typeof d["lng"] === "number"
        : it.kind === "date"
          ? typeof d["start"] === "string" && (d["start"] as string) !== ""
          : typeof d["url"] === "string" && (d["url"] as string) !== "";
    if (!ok) throw new HTTPException(400, { message: "Datos inválidos: " + (`item ${it.kind} trae data incompleta`) });
  }
  for (const req of esquema.filter((r) => r.required)) {
    if (!items.some((it) => it.kind === req.kind)) {
      throw new HTTPException(400, { message: "Datos inválidos: " + (`falta item ${req.kind} (${req.key})`) });
    }
  }
}

export async function esquemaDe(categoria: string): Promise<Array<{ kind: string; key: string; required: boolean }>> {
  const r = await queryOpt<{ esquema: string }>(
    `SELECT pl.esquema::TEXT AS esquema FROM plantillas pl JOIN categorias c ON c.id = pl.categoria_id WHERE c.slug = $1`, [categoria],
  );
  if (!r) return [];
  try {
    const v = JSON.parse(r.esquema);
    return Array.isArray(v) ? v : [];
  } catch {
    throw new HTTPException(500, { message: "Error interno del servidor" });
  }
}

export function esUuid(v: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

export interface CrearPostaRaw {
  categoria: string; titulo: string; cuerpo?: string | null; tag?: string | null; foto?: string | null;
  zone?: string | null; lat?: number | null; lng?: number | null; regla_resolucion?: string | null;
  items?: Array<{ kind: string; label?: string; data: unknown }>; estilo?: unknown;
}

// Núcleo del alta (sin HTTP): valida, inserta, difunde creada y devuelve la posta en formato feed.
// La usan POST /postas (con idempotencia y Location afuera) y borradores/publicar.
export async function crearPosta(userId: string, raw: CrearPostaRaw): Promise<Record<string, unknown>> {
  const categoria = raw.categoria.trim();
  const titulo = raw.titulo.trim();
  const cuerpo = raw.cuerpo?.trim() || "";
  const tag = raw.tag?.trim() || null;
  const foto = raw.foto?.trim() || null;
  const regla = raw.regla_resolucion?.trim() || "expira";
  if (!["consenso", "claim", "expira", "fija"].includes(regla)) {
    throw new HTTPException(400, { message: "Datos inválidos: " + ("regla_resolucion: vale consenso, claim, expira o fija") });
  }
  if ((raw.lat != null) !== (raw.lng != null)) throw new HTTPException(400, { message: "Datos inválidos: " + ("lat y lng van juntos o no van") });
  const cat = await queryOpt<{ id: string }>(`SELECT id FROM categorias WHERE slug = $1 AND active = TRUE`, [categoria]);
  if (!cat) throw new HTTPException(400, { message: "Datos inválidos: " + ("categoría desconocida") });
  validarItems((raw.items ?? []) as Array<{ kind: string; data: unknown }>, await esquemaDe(categoria));
  const estilo = JSON.stringify(normalizarEstilo(raw.estilo ?? null));
  let zone = raw.zone?.trim() || null;
  if (!zone && raw.lat != null && raw.lng != null) {
    const bounds = await query<{ name: string; boundary: string }>(
      `SELECT name, boundary::TEXT AS boundary FROM zones WHERE boundary IS NOT NULL`, [],
    );
    const polys = bounds.flatMap((b) => {
      try {
        return [{ name: b.name, boundary: JSON.parse(b.boundary) as unknown }];
      } catch {
        return [];
      }
    });
    zone = decidirZona(null, raw.lat, raw.lng, polys);
  }
  if (categoria === "venta_oferta") {
    if (!foto) throw new HTTPException(400, { message: "Datos inválidos: " + ("la venta pide foto") });
    if (!zone) throw new HTTPException(400, { message: "Datos inválidos: " + ("la venta pide zona verificada o escrita") });
  }
  const fila = await queryOne<{ id: string }>(
    `INSERT INTO postas (author_id, categoria_id, titulo, cuerpo, tag, foto, zone, lat, lng, regla_resolucion, expires_at, estilo)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, CASE WHEN $10 = 'fija' THEN NULL ELSE now() + interval '30 days' END, ($11::TEXT)::JSONB) RETURNING id`,
    [userId, cat.id, titulo, cuerpo, tag, foto, zone, raw.lat ?? null, raw.lng ?? null, regla, estilo],
  );
  for (let i = 0; i < (raw.items ?? []).length; i++) {
    const it = raw.items![i]!;
    await execute(
      `INSERT INTO posta_items (posta_id, kind, label, data, position) VALUES ($1,$2,$3,($4::TEXT)::JSONB,$5)`,
      [fila.id, it.kind, it.label ?? null, JSON.stringify(it.data ?? {}), i + 1],
    );
  }
  log("info", "posta creada", { postaId: fila.id });
  difundir("creada", { id: fila.id, actor: await usernameDe(userId) });
  const activa = await queryOpt<PostaRow>(`SELECT ${COLUMNAS} FROM v_postas_activas WHERE id = $1`, [fila.id]);
  if (!activa) throw new HTTPException(404, { message: "No encontrado" });
  return postaJson(activa);
}
