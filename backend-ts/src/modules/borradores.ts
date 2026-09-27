// TYPE: Functional
// ROLE: Motor conversacional de borradores (sin LLM: reglas deterministas verbatim).
// RESPONSIBILITY: Detectar categoría/slots, preguntar lo que falta y publicar al completar.
// MAIN OPERATION: borradoresRoutes monta crear/turno/publicar/descartar con Location e idempotencia de publicar.

import { Hono } from "hono";
import { query, queryOpt, queryOne, execute, log } from "../utils/db.ts";
import { AppError } from "../utils/error.ts";
import { authUser } from "../utils/auth.ts";
import { BorradorTurnoInput, parseBody } from "./auth/contracts.ts";
import { esquemaDe, crearPosta, type PostaRow, COLUMNAS, postaJson } from "./postas/store.ts";

interface Estado {
  categoria: string;
  titulo: string;
  cuerpo: string;
  slots: Record<string, string>;
}

interface Renglon {
  kind: string;
  key: string;
  label_es: string;
  required: boolean;
  hint?: string | null;
}

const minus = (s: string): string => s.toLowerCase();

export function detectarCategoria(texto: string): string {
  const t = minus(texto);
  const tiene = (ks: string[]): boolean => ks.some((k) => t.includes(k));
  if (tiene(["encontré", "encontre", "perdí", "perdi", "perdido", "encontrado", "extravié", "extravie", "llaves", "billetera", "documento"])) return "objetos_perdidos";
  if (tiene(["cuidado", "corte", "cortado", "sin luz", "sin agua", "peligro", "roto", "alerta", "aviso"])) return "alerta_reporte";
  if (tiene(["necesito", "ayuda", "dono", "donación", "donacion", "solidario", "colaboración", "colaboracion"])) return "ayuda_mutua";
  if (tiene(["hago", "arreglo", "arreglos", "clases", "reparo", "servicio", "ofrezco clases", "presupuesto"])) return "servicio";
  if (tiene(["vendo", "vende", "ofrezco", "oferta", "precio", "compré", "compre", "venta"])) return "venta_oferta";
  if (tiene(["propongo", "feria", "reunión", "reunion", "juntada", "encuentro", "lugar", "barrio"])) return "propuesta";
  return "propuesta";
}

function numeroAntes(tramo: string): string | null {
  const rec = tramo.trimEnd();
  let n = "";
  for (let i = rec.length - 1; i >= 0; i--) {
    const ch = rec[i]!;
    if (/[0-9]/.test(ch)) n = ch + n;
    else if ((ch === "." || ch === "," || ch === " ") && /[0-9]/.test(n)) n = ch + n;
    else break;
  }
  const dig = n.replace(/[^0-9]/g, "");
  return dig ? n.replace(/^[., ]+|[., ]+$/g, "") : null;
}

function numeroEn(tramo: string): string | null {
  let n = "";
  let empezo = false;
  for (const ch of tramo) {
    if (/[0-9]/.test(ch)) {
      n += ch;
      empezo = true;
    } else if (empezo && (ch === "." || ch === ",")) n += ch;
    else if (empezo) break;
  }
  return n.replace(/[^0-9]/g, "") ? n.replace(/^[.,]+|[.,]+$/g, "") : null;
}

function extraerPrecio(t: string): string | null {
  for (const m of ["$", "precio", "pesos", "vale", "sale", "cuesta", "compré", "compre", "costó", "costo", "pagué", "pague"]) {
    const pos = t.indexOf(m);
    if (pos < 0) continue;
    return numeroAntes(t.slice(0, pos)) ?? numeroEn(t.slice(pos + m.length));
  }
  return null;
}

function extraerMoneda(t: string): string | null {
  if (["dólar", "dolar", "usd", "u$s", "us$"].some((k) => t.includes(k))) return "USD";
  if (["pesos", "ars", "$"].some((k) => t.includes(k))) return "ARS";
  return null;
}

function extraerContacto(original: string, precio: string | undefined): string | null {
  const digPrecio = (precio ?? "").replace(/[^0-9]/g, "");
  for (const palabra of original.split(/\s+/)) {
    const limpia = palabra.replace(/^[.,;]+|[.,;]+$/g, "");
    if (limpia.startsWith("@") && limpia.length > 1) return limpia;
    if (limpia.includes("$") || limpia.includes("http") || /[a-zA-Z]/.test(limpia)) continue;
    const dig = limpia.replace(/[^0-9]/g, "");
    if (dig.length >= 7 && dig !== digPrecio) return limpia;
  }
  return null;
}

function extraerZona(original: string): string | null {
  const t = minus(original);
  let mejor: string | null = null;
  for (const m of ["zona ", "barrio ", " en "]) {
    const pos = t.indexOf(m);
    if (pos < 0) continue;
    const resto = original.slice(pos + m.length).trim();
    const fin = resto.search(/[,.;\n]/);
    const zona = (fin < 0 ? resto : resto.slice(0, fin)).trim();
    if (zona.length >= 2 && (!mejor || zona.length > mejor.length)) mejor = zona;
  }
  return mejor;
}

function extraerUrl(original: string): string | null {
  for (const p of original.split(/\s+/)) {
    const q = p.replace(/^[.,;()]+|[.,;()]+$/g, "");
    if (q.startsWith("http://") || q.startsWith("https://")) return q;
  }
  return null;
}

function extraerRubro(t: string, estado: Estado): string | null {
  if (estado.slots["rubro"] || !["servicio", "lugares"].includes(estado.categoria)) return null;
  for (const m of ["hago ", "arreglo ", "arreglos ", "clases de ", "servicio de "]) {
    const pos = t.indexOf(m);
    if (pos < 0) continue;
    const resto = t.slice(pos + m.length).trim();
    const fin = resto.search(/[,.;\n]/);
    const rubro = (fin < 0 ? resto : resto.slice(0, fin)).trim();
    if (rubro.length >= 2) return rubro;
  }
  return null;
}

function extraerFecha(t: string): string | null {
  for (const m of ["para el ", "el "]) {
    const pos = t.indexOf(m);
    if (pos < 0) continue;
    const resto = t.slice(pos + m.length).trim();
    const fin = resto.search(/[,.;\n]/);
    const f = (fin < 0 ? resto : resto.slice(0, fin)).trim();
    if (f.length >= 2) return f;
  }
  return null;
}

/** Junta slots verbatim del texto (sin corregir al vecino). */
export function juntarSlots(estado: Estado, texto: string): void {
  const t = minus(texto);
  const precio = extraerPrecio(t);
  if (precio) estado.slots["precio"] = precio;
  const moneda = extraerMoneda(t);
  if (moneda) estado.slots["moneda"] = moneda;
  if (t.includes("nuevo") || t.includes("nueva")) estado.slots["estado"] = "nuevo";
  else if (t.includes("usado") || t.includes("usada")) estado.slots["estado"] = "usado";
  const contacto = extraerContacto(texto, estado.slots["precio"]);
  if (contacto) estado.slots["contacto"] = contacto;
  const zona = extraerZona(texto);
  if (zona) estado.slots["zona"] = zona;
  const url = extraerUrl(texto);
  if (url) estado.slots["foto"] = url;
  const rubro = extraerRubro(t, estado);
  if (rubro) estado.slots["rubro"] = rubro;
  const fecha = extraerFecha(t);
  if (fecha) estado.slots["fecha"] = fecha;
}

function sugerenciaCompra(texto: string, estado: Estado): string | null {
  const t = minus(texto);
  const esCompra = ["compré", "compre", "me costó", "me costo", "pagué", "pague"].some((k) => t.includes(k));
  if (!esCompra) return null;
  const compra = extraerPrecio(t);
  if (!compra) return null;
  const usado = estado.slots["estado"] === "usado" || t.includes("usado") || t.includes("usada");
  if (!usado) return null;
  const n = Number(compra.replace(/\./g, "").replace(",", "."));
  if (!Number.isFinite(n)) return null;
  const sug = Math.round(n * 1.2);
  return `Si la compraste a ${compra} y está usada, con un +20% quedaría en ${sug}. ¿Te sirve ese precio? Decime moneda y estado.`;
}

export function faltante(estado: Estado, esquema: Renglon[]): string[] {
  const f: string[] = [];
  if ([...estado.titulo].length < 3) f.push("titulo");
  for (const r of esquema.filter((r) => r.required)) {
    if (!estado.slots[r.key]) f.push(r.key);
  }
  if (estado.categoria === "venta_oferta" && !estado.slots["zona"]) f.push("zona");
  return f;
}

function preguntaPor(clave: string): string {
  switch (clave) {
    case "titulo": return "Contame un poco más, con eso solo no armo el título.";
    case "precio": return "¿A cuánto la vendés? Pasame el precio.";
    case "moneda": return "¿En qué moneda? (pesos, dólares...)";
    case "foto": return "Pasame una foto (un link http...) o describila y la publicamos igual cuando me digas.";
    case "contacto": return "¿Cómo te ubican? Pasame un teléfono o red.";
    case "rubro": return "¿Qué rubro es? (ej. plomería, clases, arreglo)";
    case "direccion": return "¿Dónde queda? Pasame la dirección o zona.";
    case "zona": return "¿En qué zona es? Escribila como la conozcan en el barrio.";
    case "fecha": return "¿Cuándo sería? Pasame la fecha si ya hay.";
    default: return `Pasame ${clave}.`;
  }
}

function responder(estado: Estado, texto: string, esquema: Renglon[]): string {
  let r = "";
  const sug = sugerenciaCompra(texto, estado);
  if (sug) r += sug + " ";
  const f = faltante(estado, esquema);
  if (f.length === 0) r += "Listo, ya está completa. Publicala cuando quieras.";
  else {
    r += preguntaPor(f[0]!);
    if (f.length > 1) r += ` (Después te pido: ${f.slice(1).join(",")}.)`;
  }
  return r;
}

function salida(id: string, respuesta: string, estado: Estado, esquema: Renglon[]): Record<string, unknown> {
  const f = faltante(estado, esquema);
  return {
    borrador_id: id, respuesta,
    vista_previa: { titulo: estado.titulo, cuerpo: estado.cuerpo, categoria: estado.categoria, items: estado.slots, faltante: f },
    completa: f.length === 0,
  };
}

async function leerEstado(userId: string, id: string): Promise<Estado> {
  const r = await queryOpt<{ contenido: string }>(
    `SELECT contenido::TEXT AS contenido FROM posta_borradores WHERE id = $1 AND autor_id = $2 AND estado = 'pendiente'`, [id, userId],
  );
  if (!r) throw AppError.notFound();
  try {
    return JSON.parse(r.contenido) as Estado;
  } catch {
    throw AppError.internal("borrador roto");
  }
}

async function guardarMensajes(id: string, mensajes: Array<[string, string]>): Promise<void> {
  const max = await queryOne<{ maximo: string }>(
    `SELECT COALESCE(MAX(position), 0) AS maximo FROM posta_borrador_mensajes WHERE borrador_id = $1`, [id],
  );
  let pos = Number(max.maximo);
  for (const [texto, rol] of mensajes) {
    pos += 1;
    await execute(`INSERT INTO posta_borrador_mensajes (borrador_id, rol, contenido, position) VALUES ($1,$2,$3,$4)`, [id, rol, texto, pos]);
  }
}

export function borradoresRoutes(): Hono {
  const app = new Hono();

  // Abre un borrador con el primer texto; 201 + Location.
  app.post("/borradores", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(BorradorTurnoInput, c);
    const texto = input.texto.trim();
    if (!texto) throw AppError.validation("el texto no puede estar vacío");
    const estado: Estado = {
      categoria: detectarCategoria(texto),
      titulo: [...texto].slice(0, 120).join("").trim(),
      cuerpo: texto, slots: {},
    };
    juntarSlots(estado, texto);
    const esquema = (await esquemaDe(estado.categoria)) as Renglon[];
    const respuesta = responder(estado, texto, esquema);
    const fila = await queryOne<{ id: string }>(
      `INSERT INTO posta_borradores (autor_id, contenido) VALUES ($1, ($2::TEXT)::JSONB) RETURNING id`,
      [me.userId, JSON.stringify(estado)],
    );
    await guardarMensajes(fila.id, [[texto, "usuario"], [respuesta, "agente"]]);
    c.header("Location", `/borradores/${fila.id}`);
    return c.json(salida(fila.id, respuesta, estado, esquema), 201);
  });

  // Suma un turno; 200 con previa actualizada.
  app.post("/borradores/:id/turno", async (c) => {
    const me = await authUser(c);
    const input = await parseBody(BorradorTurnoInput, c);
    const texto = input.texto.trim();
    if (!texto) throw AppError.validation("el texto no puede estar vacío");
    const estado = await leerEstado(me.userId, c.req.param("id"));
    estado.cuerpo = estado.cuerpo ? `${estado.cuerpo}\n${texto}` : texto;
    juntarSlots(estado, texto);
    const esquema = (await esquemaDe(estado.categoria)) as Renglon[];
    const respuesta = responder(estado, texto, esquema);
    await execute(`UPDATE posta_borradores SET contenido = ($3::TEXT)::JSONB WHERE id = $1 AND autor_id = $2`,
      [c.req.param("id"), me.userId, JSON.stringify(estado)]);
    await guardarMensajes(c.req.param("id"), [[texto, "usuario"], [respuesta, "agente"]]);
    return c.json(salida(c.req.param("id"), respuesta, estado, esquema), 200);
  });

  // Publica el borrador completo; idempotente (republicar devuelve la misma posta); 201 + Location.
  app.post("/borradores/:id/publicar", async (c) => {
    const me = await authUser(c);
    const id = c.req.param("id");
    const ya = await queryOpt<{ posta_resultante_id: string | null }>(
      `SELECT posta_resultante_id FROM posta_borradores WHERE id = $1 AND autor_id = $2 AND estado = 'aprobado'`, [id, me.userId],
    );
    if (ya?.posta_resultante_id) {
      const p = await queryOpt<PostaRow>(`SELECT ${COLUMNAS} FROM v_postas_activas WHERE id = $1`, [ya.posta_resultante_id]);
      if (!p) throw AppError.notFound();
      c.header("Location", `/postas/${p.id}`);
      return c.json(postaJson(p), 201);
    }
    const estado = await leerEstado(me.userId, id);
    const esquema = (await esquemaDe(estado.categoria)) as Renglon[];
    const f = faltante(estado, esquema);
    if (f.length > 0) throw AppError.validation(`al borrador le falta: ${f.join(", ")}`);
    const items = esquema.flatMap((r) => {
      const val = estado.slots[r.key];
      if (!val) return [];
      const data = r.kind === "image" ? { url: val }
        : r.kind === "date" ? { start: val }
        : r.kind === "location" ? { zone: val }
        : { key: r.key, value: val };
      return [{ kind: r.kind, label: r.label_es, data }];
    });
    if (estado.slots["estado"]) {
      items.push({ kind: "attribute", label: "Estado", data: { key: "estado", value: estado.slots["estado"] } });
    }
    const posta = await crearPosta(me.userId, {
      categoria: estado.categoria, titulo: estado.titulo, cuerpo: estado.cuerpo,
      foto: estado.slots["foto"], zone: estado.slots["zona"] ?? estado.slots["direccion"],
      items,
    });
    const pid = posta["id"] as string;
    const n = await execute(
      `UPDATE posta_borradores SET estado = 'aprobado', posta_resultante_id = $2 WHERE id = $1 AND autor_id = $3 AND estado = 'pendiente'`,
      [id, pid, me.userId],
    );
    if (n === 0) {
      const otra = await queryOpt<{ posta_resultante_id: string | null }>(
        `SELECT posta_resultante_id FROM posta_borradores WHERE id = $1 AND autor_id = $2 AND estado = 'aprobado'`, [id, me.userId],
      );
      if (otra?.posta_resultante_id) {
        const p = await queryOpt<PostaRow>(`SELECT ${COLUMNAS} FROM v_postas_activas WHERE id = $1`, [otra.posta_resultante_id]);
        if (!p) throw AppError.notFound();
        c.header("Location", `/postas/${p.id}`);
        return c.json(postaJson(p), 201);
      }
      throw AppError.notFound();
    }
    log("info", "borrador publicado", { borradorId: id, postaId: pid });
    c.header("Location", `/postas/${pid}`);
    return c.json(posta, 201);
  });

  // Descarta el borrador pendiente; 200 {borrador_id, estado}.
  app.delete("/borradores/:id", async (c) => {
    const me = await authUser(c);
    const id = c.req.param("id");
    const n = await execute(
      `UPDATE posta_borradores SET estado = 'descartado' WHERE id = $1 AND autor_id = $2 AND estado = 'pendiente'`, [id, me.userId],
    );
    if (n === 0) throw AppError.notFound();
    return c.json({ borrador_id: id, estado: "descartado" }, 200);
  });

  return app;
}
