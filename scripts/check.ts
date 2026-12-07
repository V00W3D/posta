// TYPE: Functional
// ROLE: Verificación estática única del repo (antes 7 checkers sueltos).
// RESPONSIBILITY: Correr un chequeo por subcomando (estilo, lenguaje, diseño,
//   tipografía, layout, jsdoc, modularidad). Uso: bun scripts/check.ts <cmd>.
// DEFINES: nada (solo uso CLI).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

// ── style (antes check-style.ts) ──
type ViolationEst = { file: string; line: number; rule: string; text: string };

const ALLOW_NEW_EST = new Set([
  "Map", "Set", "WeakMap", "WeakSet", "Date", "URL", "URLSearchParams",
  "Error", "TypeError", "RangeError", "SyntaxError", "Promise", "RegExp",
  "FormData", "AbortController", "AbortSignal", "Headers", "Request", "Response", "Hono",
  "HTTPException", "CustomEvent", "KeyboardEvent", "IntersectionObserver", "ResizeObserver", "BroadcastChannel",
  "WebSocket", "Image", "Uint8Array", "Previewer", "AsyncLocalStorage", "TextEncoder",
  "MediaRecorder", "RecorderCtor", "Blob", "File",
]);

// Reemplaza comentarios y strings por espacios (preserva \n) para regex deterministas.
const stripEst = (src: string): string => {
  let out = "", i = 0, n = src.length;
  let q: string | null = null; // comilla actual
  while (i < n) {
    const c = src[i], nx = src[i + 1] ?? "";
    if (q) {
      if (c === "\n") { out += "\n"; i++; continue; }
      if (c === "\\") { out += "  "; i += 2; continue; }
      if (c === q) { q = null; out += " "; i++; continue; }
      // template: ${ } se trata como código? simplificamos: lo opacamos igual
      out += " "; i++; continue;
    }
    if (c === '"' || c === "'" || c === "`") { q = c; out += " "; i++; continue; }
    if (c === "/" && nx === "/") { while (i < n && src[i] !== "\n") { out += " "; i++; } continue; }
    if (c === "/" && nx === "*") {
      out += "  "; i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
        out += src[i] === "\n" ? "\n" : " "; i++;
      }
      out += "  "; i += 2; continue;
    }
    out += c; i++;
  }
  return out;
};

const hasAugEst = (raw: string): boolean =>
  /framework augmentation:\s*\S+/.test(raw);

// Intención: una sola pasada de regex por línea sobre código ya opacado;
// qué falla si: falsos positivos por regex → se ajustan patrones, no el alcance.
// Efecto: lista de violaciones con archivo/línea/regla.
const checkSourceEst = (file: string, raw: string): ViolationEst[] => {
  const v: ViolationEst[] = [];
  const src = stripEst(raw);
  const lines = src.split("\n");
  const isDts = file.endsWith(".d.ts");
  const exemptInterface = isDts && hasAugEst(raw);
  lines.forEach((ln, idx) => {
    const line = idx + 1;
    const push = (rule: string) => v.push({ file, line, rule, text: ln.trim().slice(0, 120) });
    if (/\bclass\b(?!:)(\s+\w|\s*\{)/.test(ln)) push("RC-01:class");
    if (/\b(class|interface)\s+[A-Za-z_$][\w$]*\s+extends\b/.test(ln)) push("RC-01:extends");
    if (/\bimplements\b/.test(ln)) push("RC-01:implements");
    if (/\bsuper\b/.test(ln)) push("RC-01:super");
    if (/\bthis\b/.test(ln)) push("RC-01:this");
    if (/\babstract\b/.test(ln)) push("RC-01:abstract");
    if (/(^|[\s{;])public\b/.test(ln)) push("RC-01:public");
    if (/(^|[\s{;])private\b/.test(ln)) push("RC-01:private");
    if (/(^|[\s{;])protected\b/.test(ln)) push("RC-01:protected");
    if (/\bstatic\b/.test(ln) && !/import\s*\(/.test(ln)) push("RC-01:static");
    if (/\breadonly\b/.test(ln) && !/\bas\s+readonly\b/.test(ln) && !/:\s*readonly\b/.test(ln) && !/\breadonly\s+[\w$[\]]/.test(ln)) push("RC-01:readonly");
    if (/(^|[{,;])\s*get\s+[A-Za-z_$][\w$]*\s*\(/.test(ln)) push("RC-01:getter");
    if (/(^|[{,;])\s*set\s+[A-Za-z_$][\w$]*\s*\(/.test(ln)) push("RC-01:setter");
    if (/^\s*@\w/.test(ln)) push("RC-01:decorador");
    if (/\bfunction\b\s*[\*(]/.test(ln) || /\bfunction\b\s+[A-Za-z_$]/.test(ln) || /=\s*function\b/.test(ln)) push("RC-02:function");
    // método abreviado { m() {} }: línea con nombre(...) { sin =>, :, =, ni palabra clave
    const t = ln.trim();
    if (
      /^(async\s+)?\*?[A-Za-z_$][\w$]*\s*\([^)]*\)\s*\{/.test(t) &&
      !t.includes("=>") && !t.includes(":") && !t.includes("=") &&
      !/^(if|for|while|switch|catch|function)\b/.test(t)
    ) push("RC-02:metodo-abreviado");
    if (/\binterface\b/.test(ln) && !exemptInterface) push("RC-03:interface");
    const m = ln.match(/\bnew\s+([A-Za-z_$][\w$]*)(?:\.([A-Za-z_$][\w$]*))?\s*\(?/);
    if (m) {
      const base = m[1];
      if (base === "Intl") return;
      if (!ALLOW_NEW_EST.has(base)) push("RC-01:new:" + base);
    }
  });
  return v;
};

const SCOPES_EST = ["backend", "frontend/src", "scripts"];
const EXCL_EST = [/node_modules/, /\/build\//, /\.svelte-kit\//, /drizzle\//, /\.test\./, /scripts\/check.ts/];

const walkEst = async (dir: string, acc: string[]): Promise<void> => {
  const { readdir } = await import("node:fs/promises");
  let entries: any[] = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = dir + "/" + e.name;
    if (EXCL_EST.some((rx) => rx.test(p))) continue;
    if (e.isDirectory()) await walkEst(p, acc);
    else if (/\.tsx?$/.test(p) || /\.svelte$/.test(p)) acc.push(p);
  }
};

const extractEst = (file: string, raw: string): Array<[string, string]> => {
  if (!file.endsWith(".svelte")) return [[file, raw]];
  const parts: Array<[string, string]> = [];
  const rx = /<script[^>]*>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = rx.exec(raw))) parts.push([file + " <script>", m[1]]);
  return parts;
};

const checkTreeEst = async (root: string): Promise<ViolationEst[]> => {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const files: string[] = [];
  for (const s of SCOPES_EST) await walkEst(join(root, s), files);
  // configs propias .ts de raíz
  for (const f of ["svelte.config.ts", "vite.config.ts", "drizzle.config.ts", "svelte.config.js", "vite.config.js"]) {
    try { await readFile(join(root, f), "utf8"); files.push(join(root, f)); } catch { /* ausente */ }
  }
  const out: ViolationEst[] = [];
  for (const f of files) {
    if (EXCL_EST.some((rx) => rx.test(f))) continue;
    const raw = await readFile(f, "utf8");
    for (const [name, code] of extractEst(f, raw)) out.push(...checkSourceEst(name, code));
  }
  return out;
};

const cmdStyle = async (rest: string[]): Promise<void> => {
  const root = process.cwd();
  const vs = await checkTreeEst(root);
  for (const x of vs) console.log(`${x.file}:${x.line}: ${x.rule}: ${x.text}`);
  if (vs.length > 0) { console.error(`check-style: ${vs.length} violación(es)`); process.exit(1); }
  console.log("check-style: OK");
};

// ── design (antes check-design.ts) ──
type ViolationDis = { file: string; line: number; rule: string; text: string };

/** Prefijos de color que distinguen un token de color de un tamaño/borde. */
const COLOR_PREFIX_DIS = /^(ink|paper|post|field|brand|on-brand|on-senal|senal|caution|success|warning|danger|info|scrim|disabled)(-|$)/;

/** Archivos donde los literales de color están permitidos (fuente de tokens o generados). */
// Fuentes de color legítimas. Las rutas se actualizan con el código: al
// renombrar `design-system/` a `diseno/`, la lista seguía apuntando al nombre
// viejo y el chequeo marcaba como violación la propia fuente de tokens.
const isTokenDis = (file: string): boolean =>
  file.endsWith("frontend/src/app.css") ||
  file.includes("frontend/src/lib/diseno/") ||
  // Correo HTML: los clientes de correo no entienden var(--token), así que
  // las plantillas llevan el hex en línea por necesidad, no por descuido.
  file.endsWith("backend/src/api/notify/templates.ts") ||
  file.includes("features/carpeta/") ||
  file.includes("routes/carpeta/") ||
  file.includes("/diagramas/");

/** Reemplaza solo comentarios (línea, bloque y HTML) por espacios; los strings se conservan (las clases viven en atributos). */
const stripCommentsDis = (src: string): string => {
  let out = "", i = 0, n = src.length;
  let q: string | null = null;
  while (i < n) {
    const c = src[i], nx = src[i + 1] ?? "";
    if (q) {
      out += c; i++;
      if (c === "\\" && i < n) { out += src[i]; i++; continue; }
      if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") { q = c; out += c; i++; continue; }
    if (c === "/" && nx === "/") { while (i < n && src[i] !== "\n") { out += " "; i++; } continue; }
    if (c === "/" && nx === "*") {
      out += "  "; i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
        out += src[i] === "\n" ? "\n" : " "; i++;
      }
      out += "  "; i += 2; continue;
    }
    if (c === "<" && src.startsWith("!--", i + 1)) {
      const end = src.indexOf("-->", i + 4);
      const stop = end < 0 ? n : end + 3;
      while (i < stop) { out += src[i] === "\n" ? "\n" : " "; i++; }
      continue;
    }
    out += c; i++;
  }
  return out;
};

/** Reemplaza comentarios y strings por espacios (preserva \n) para regex deterministas. */
const stripDis = (src: string): string => {
  let out = "", i = 0, n = src.length;
  let q: string | null = null;
  while (i < n) {
    const c = src[i], nx = src[i + 1] ?? "";
    if (q) {
      if (c === "\n") { out += "\n"; i++; continue; }
      if (c === "\\") { out += "  "; i += 2; continue; }
      if (c === q) { q = null; out += " "; i++; continue; }
      out += " "; i++; continue;
    }
    if (c === '"' || c === "'" || c === "`") { q = c; out += " "; i++; continue; }
    if (c === "/" && nx === "/") { while (i < n && src[i] !== "\n") { out += " "; i++; } continue; }
    if (c === "/" && nx === "*") {
      out += "  "; i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
        out += src[i] === "\n" ? "\n" : " "; i++;
      }
      out += "  "; i += 2; continue;
    }
    if (c === "<" && nx === "!") {
      const end = src.indexOf("-->", i + 2);
      const stop = end < 0 ? n : end + 3;
      while (i < stop) { out += src[i] === "\n" ? "\n" : " "; i++; }
      continue;
    }
    out += c; i++;
  }
  return out;
};

/** Expande #rgb a #rrggbb y normaliza a minúsculas; nulo si no es hex válido. */
const normHexDis = (h: string): string | null => {
  const s = h.toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(s)) return "#" + s[1]! + s[1]! + s[2]! + s[2]! + s[3]! + s[3]!;
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  return null;
};

/** Luminancia relativa WCAG 2.x de un hex #rrggbb (0–1). */
const luminanciaDis = (hex: string): number => {
  const c = [1, 3, 5].map((j) => {
    const v = parseInt(hex.slice(j, j + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};

/** Ratio de contrasteDis WCAG entre dos hex (1–21). */
const contrasteDis = (a: string, b: string): number => {
  const pair = [luminanciaDis(a), luminanciaDis(b)].sort((x, y) => y - x);
  return (pair[0]! + 0.05) / (pair[1]! + 0.05);
};

/**
 * Intención: CA-01-01 — ningún literal de color fuera de archivos de tokens;
 * qué falla si: un hex en comentario/string parece código → se opaca antes del regex.
 * Efecto: violaciones con archivo/línea/regla.
 */
const checkLiteralsDis = (file: string, raw: string): ViolationDis[] => {
  if (isTokenDis(file)) return [];
  // Estilos con <style> sí cuentan; el resto del .svelte también (clases inline con style="color:#...").
  const src = stripCommentsDis(raw);
  const v: ViolationDis[] = [];
  const lines = src.split("\n");
  const rx = /#[0-9a-fA-F]{3,8}\b|\b(?:rgb|hsl)a?\s*\(/g;
  lines.forEach((ln, idx) => {
    // El hex del campo de datos accent_hex es catálogo (lo gobierna CA-01-05), no UI.
    if (/accent[_-]?hex/i.test(ln)) return;
    let m: RegExpExecArray | null;
    rx.lastIndex = 0;
    while ((m = rx.exec(ln))) {
      if (m[0].startsWith("#") && !/^#[0-9a-fA-F]{3}([^0-9a-fA-F]|$)|^#[0-9a-fA-F]{6}([^0-9a-fA-F]|$)/.test(m[0] + " ")) continue;
      v.push({ file, line: idx + 1, rule: "CA-01-01:color-literal", text: ln.trim().slice(0, 120) });
      break;
    }
  });
  return v;
};

/** Parsea --color-<nombre>: <valor> del @theme de app.css (solo valores hex). */
const parseTokensDis = (css: string): Map<string, string> => {
  const out = new Map<string, string>();
  // Solo el tema claro (@theme): el bloque [data-tema='oscuro'] remapea
  // los mismos nombres y no debe sobrescribir la fuente clara.
  const claro = css.split("[data-tema")[0]!;
  const rx = /--color-([a-z0-9_-]+)\s*:\s*([^;]+);/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(claro))) {
    const val = m[2]!.trim();
    const hex = val.match(/#[0-9a-fA-F]{3,6}/);
    if (hex) {
      const n = normHexDis(hex[0]);
      if (n) out.set(m[1]!, n);
    }
  }
  return out;
};

/**
 * Intención: CA-01-03 — fallar si una clase bg-/text-/border- nombra un token no definido;
 * qué falla si: anchos (border-2) o z-* parecen tokens → solo se juzgan prefijos de color.
 * Efecto: violaciones con el token inexistente.
 */
const checkTokenClassesDis = (file: string, raw: string, tokens: Set<string>): ViolationDis[] => {
  if (file.endsWith("app.css")) return [];
  const src = stripCommentsDis(raw);
  const v: ViolationDis[] = [];
  const rx = /(?:bg|text|border)-([a-z0-9][a-z0-9_-]*)/g;
  const lines = src.split("\n");
  lines.forEach((ln, idx) => {
    let m: RegExpExecArray | null;
    rx.lastIndex = 0;
    while ((m = rx.exec(ln))) {
      const tok = m[1]!.split("/")[0]!;
      if (!tok.includes("-")) continue; // talle o base sin escala (border-2, text-ink): no es referencia a token
      if (!COLOR_PREFIX_DIS.test(tok)) continue;
      if (!tokens.has(tok)) v.push({ file, line: idx + 1, rule: "CA-01-03:token-inexistente:" + tok, text: ln.trim().slice(0, 120) });
    }
  });
  return v;
};

/** Pares texto/fondo exigidos por CA-01-02 (AA 4.5 texto) y CA-01-04 (3 UI). */
const paresContrasteDis = (): Array<{ fg: string; bg: string; min: number; rule: string }> => {
  const papeles = ["venta_oferta", "objetos_perdidos", "alerta_reporte", "ayuda_mutua", "propuesta", "servicio", "lugares"];
  const out: Array<{ fg: string; bg: string; min: number; rule: string }> = [
    { fg: "ink-900", bg: "paper", min: 4.5, rule: "CA-01-02" },
    { fg: "on-brand", bg: "brand", min: 4.5, rule: "CA-01-02" },
  ];
  for (const p of papeles) out.push({ fg: "ink-900", bg: "post-fondo-" + p, min: 4.5, rule: "CA-01-02" });
  for (const bg of ["paper", "paper-raised", "paper-sunken", "field"]) {
    out.push({ fg: "field-border", bg, min: 3, rule: "CA-01-04" });
  }
  return out;
};

/**
 * Intención: CA-01-02/04 — medir WCAG con los valores leídos de app.css, sin hardcodear;
 * qué falla si: un token renombrado no existe → se reporta como faltante, no como 0.
 * Efecto: violaciones con el ratio medido.
 */
const checkContrastesDis = (tokens: Map<string, string>): ViolationDis[] => {
  const v: ViolationDis[] = [];
  for (const p of paresContrasteDis()) {
    const fg = tokens.get(p.fg);
    const bg = tokens.get(p.bg);
    if (!fg || !bg) {
      v.push({ file: "frontend/src/app.css", line: 1, rule: p.rule + ":token-faltante:" + (!fg ? p.fg : p.bg), text: `${p.fg} sobre ${p.bg}: token sin valor hex` });
      continue;
    }
    const r = contrasteDis(fg, bg);
    if (r < p.min) v.push({ file: "frontend/src/app.css", line: 1, rule: `${p.rule}:contrasteDis:${p.fg}/${p.bg}`, text: `${p.fg} sobre ${p.bg}: ${r.toFixed(2)} < ${p.min}` });
  }
  return v;
};

/** Parsea accent_hex por slug desde el seed del backend. */
const parseSeedAccentsDis = (seed: string): Map<string, string> => {
  const out = new Map<string, string>();
  const rx = /slug:\s*'([^']+)'[^}]*?accent_hex:\s*'([^']+)'/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(seed))) {
    const n = normHexDis(m[2]!);
    if (n) out.set(m[1]!, n);
  }
  return out;
};

/** Parsea BACKGROUNDS slug → acento desde note-palette.ts (por posición, sin nombrar claves). */
const parseCintasDis = (palette: string): Map<string, string> => {
  const out = new Map<string, string>();
  const rx = /(\w+):\s*\{\s*\w+:\s*'([^']+)'\s*,\s*\w+:\s*'([^']+)'/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(palette))) {
    const n = normHexDis(m[3]!);
    if (n) out.set(m[1]!, n);
  }
  return out;
};

/**
 * Intención: CA-01-05 — el accent_hex del seed coincide con el acento del posta;
 * qué falla si: se compara con mayúsculas distintas → se normaliza a minúsculas.
 * Efecto: una violación por categoría divergente.
 */
const checkCintasDis = (seed: Map<string, string>, cintas: Map<string, string>): ViolationDis[] => {
  const v: ViolationDis[] = [];
  for (const [slug, acc] of seed) {
    const cinta = cintas.get(slug);
    if (!cinta) {
      v.push({ file: "frontend/src/lib/features/postas/note-palette.ts", line: 1, rule: "CA-01-05:acento-faltante:" + slug, text: `sin acento para ${slug}` });
    } else if (cinta !== acc) {
      v.push({ file: "frontend/src/lib/features/postas/note-palette.ts", line: 1, rule: "CA-01-05:deriva:" + slug, text: `${slug}: seed ${acc} != acento ${cinta}` });
    }
  }
  return v;
};

const SCOPES_DIS = ["frontend/src", "backend/src", "scripts"];
const EXCL_DIS = [/node_modules/, /\/build\//, /\.svelte-kit\//, /drizzle\//, /\.test\./, /scripts\/check.ts/];

const walkDis = async (dir: string, acc: string[]): Promise<void> => {
  const { readdir } = await import("node:fs/promises");
  let entries: any[] = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = dir + "/" + e.name;
    if (EXCL_DIS.some((rx) => rx.test(p))) continue;
    if (e.isDirectory()) await walkDis(p, acc);
    else if (/\.(ts|svelte|css)$/.test(p)) acc.push(p);
  }
};

/** Recorre el árbol y aplica los 5 CA de DIS-01. */
const checkTreeDis = async (root: string): Promise<ViolationDis[]> => {
  const { readFile } = await import("node:fs/promises");
  const { join, relative } = await import("node:path");
  const files: string[] = [];
  for (const s of SCOPES_DIS) await walkDis(join(root, s), files);
  const out: ViolationDis[] = [];
  let css = "";
  try { css = await readFile(join(root, "frontend/src/app.css"), "utf8"); } catch { /* sin tokens */ }
  const tokens = parseTokensDis(css);
  const names = new Set(tokens.keys());
  for (const f of files) {
    const rel = relative(root, f);
    const raw = await readFile(f, "utf8");
    out.push(...checkLiteralsDis(rel, raw).map((x) => ({ ...x, file: f })));
    if (/\.(svelte|ts)$/.test(f)) out.push(...checkTokenClassesDis(rel, raw, names).map((x) => ({ ...x, file: f })));
  }
  out.push(...checkContrastesDis(tokens));
  try {
    const seed = await readFile(join(root, "backend/src/scripts/seed.ts"), "utf8");
    const pal = await readFile(join(root, "frontend/src/lib/features/postas/note-palette.ts"), "utf8");
    out.push(...checkCintasDis(parseSeedAccentsDis(seed), parseCintasDis(pal)));
  } catch { /* seed o paleta ausentes: no se juzga */ }
  return out;
};

const cmdDesign = async (rest: string[]): Promise<void> => {
  const root = process.cwd();
  const vs = await checkTreeDis(root);
  for (const x of vs) console.log(`${x.file}:${x.line}: ${x.rule}: ${x.text}`);
  if (vs.length > 0) { console.error(`check-design: ${vs.length} violación(es)`); process.exit(1); }
  console.log("check-design: OK");
};

// ── language (antes check-language.ts) ──
type ViolationLen = { file: string; line: number; word: string; suggestion: string };
type DictLen = Map<string, string>; // segmento en minúsculas → equivalente inglés

// Decisión del dueño (card 97): el código va en inglés pero el contrato wire
// (JSON/DB en snake_case) se mantiene; por eso las propiedades de objeto que
// sean campos wire conocidos no se reportan como identificadores.
const WIRE_FIELDS_LEN = new Set([
  "categoria", "categorias", "mensajes", "mensaje", "visibilidad", "cuenta",
  "contrasena", "telefono", "nombre", "tipo", "estado", "valor", "valores",
  "perfil", "grupo", "grupos", "miembro", "miembros", "poste", "postas", "posta",
  "reportes", "motivo", "detalle", "cuerpo", "destino", "origen", "clave",
  "alcance", "contexto", "objeto", "evento", "eventos", "foto", "mapa",
  "parcela", "parcelas", "atributos", "ajustes", "terminos", "normas",
  "notificaciones", "avisos", "sesion", "sesiones", "rol", "lista", "zona",
  "veredicto", "juicio", "voces", "motivos", "reputacion", "ganador", "votos",
  "porcentaje", "juez", "confianza", "contenido", "rubro", "bien", "mal",
  "email_verificado", "phone_verificado", "grupoid",
  "autor", "hasta", "orden",
  "ayuda", "fecha",
  "pais", "provincia",
  "solicitada_por_mi",
  "desafio", "codigo", "secreto", "totpsecreto", "recordarme",
  "n_mensajes", "ultimos_mensajes", "n_guardados",
  "modo_evento", "fecha_evento", "mi_asistencia", "n_asistentes",
  "persistente", "terminos_aceptados", "terminos_version", "terminosversion",
  "email_verificado",
  "canal", "resolver", "crear",
  "regla_resolucion",
  "precio_final", "moneda", "fecha_hora", "lugar",
  "datos", "terminos",
]);

// Identificadores de la lista «Se mantienen» del 97: nunca son violación.
const KEEP_LEN = new Set([
  "posta_sid", "shell", "authlayout", "logo", "claim", "spam", "slug",
  "paper", "ink", "brand", "field", "scrim",
]);

// Segmentos de la tabla que son palabras inglesas válidas: partir una entrada
// compuesta (ej: `email_verificado`, `limpiarTokens`) no los vuelve rechazo.
const ENGLISH_PARTS_LEN = new Set([
  "id", "user", "users", "input", "password", "email", "token", "tokens", "visible",
  "admin", "key", "value", "type", "name", "code", "data", "list", "role",
  "version", "text", "title", "photo", "group", "message", "label", "icon",
]);

const TILDE_RX_LEN = /[áéíóúüñÁÉÍÓÚÜÑ]/;
const IDENT_RX_LEN = /[A-Za-z_$áéíóúüñÁÉÍÓÚÜÑ][\w$áéíóúüñÁÉÍÓÚÜÑ]*/g;

// Parte por camelCase, snake_case y kebab-case.
const segmentsLen = (ident: string): string[] =>
  ident
    .split(/[_$\-]+/)
    .flatMap((p) => p.split(/(?<=[a-záéíóúüñ])(?=[A-ZÁÉÍÓÚÜÑ])|(?<=[A-ZÁÉÍÓÚÜÑ])(?=[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ])/))
    .filter((s) => s.length > 0);

// Lee la lista de rechazo desde nombres-prohibidos.md: celdas con backticks de la primera
// columna de cada tabla markdown entre CARD-START id=97 y CARD-END.
const loadDictionaryLen = (tasks: string): DictLen => {
  // Archivo propio: la tabla es todo el contenido. Si viniera con los
  // marcadores de la vieja bitácora, se recorta igual.
  const start = tasks.indexOf("CARD-START id=97");
  const end = tasks.indexOf("CARD-END id=97");
  const block = start >= 0 && end > start ? tasks.slice(start, end) : tasks;
  const dict: DictLen = new Map();
  for (const line of block.split("\n")) {
    const m = line.match(/^\s*\|([^|]+)\|([^|]+)\|/);
    if (!m || /Español/.test(m[1])) continue;
    const es = m[1].match(/`([^`]+)`/);
    const en = m[2].match(/`([^`]+)`/);
    if (!es || !en) continue;
    // Clave por segmento (minúsculas) y también forma completa para snake_case.
    const full = es[1].trim().toLowerCase();
    const parts = segmentsLen(es[1].trim());
    const compound = parts.length > 1;
    for (const s of parts) {
      const k = s.toLowerCase();
      // Entrada compuesta: el segmento solo vale si es largo y no es inglés.
      // (Sin esto, `esAdmin` aportaría `es`, y `label_es` ya es wire.)
      if (compound && (k.length < 3 || ENGLISH_PARTS_LEN.has(k))) continue;
      if (ENGLISH_PARTS_LEN.has(k)) continue;
      if (!dict.has(k)) dict.set(k, en[1].trim());
    }
    if (!dict.has(full)) dict.set(full, en[1].trim());
  }
  if (dict.size === 0) throw new Error("check-language: la tabla de nombres está vacía");
  return dict;
};

// Traduce un identificador al inglés segmento por segmento (conserva estilo).
const suggestLen = (ident: string, dict: DictLen): string => {
  const isSnake = ident.includes("_");
  const parts = segmentsLen(ident);
  const out = parts.map((p) => {
    const t = dict.get(p.toLowerCase());
    if (!t) return p;
    // Si el segmento era capitalizado, capitaliza la sugerencia.
    return /^[A-ZÁÉÍÓÚÜÑ]/.test(p) ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  });
  if (isSnake) return out.join("_").toLowerCase();
  return out.join("");
};

// Reemplaza comentarios y strings por espacios (preserva \n) para regex deterministas.
const stripLen = (src: string): string => {
  let out = "", i = 0, n = src.length;
  let q: string | null = null;
  while (i < n) {
    const c = src[i], nx = src[i + 1] ?? "";
    if (q) {
      if (c === "\n") { out += "\n"; i++; continue; }
      if (c === "\\") { out += "  "; i += 2; continue; }
      if (c === q) { q = null; out += " "; i++; continue; }
      out += " "; i++; continue;
    }
    if (c === '"' || c === "'" || c === "`") { q = c; out += " "; i++; continue; }
    if (c === "/" && nx === "/") { while (i < n && src[i] !== "\n") { out += " "; i++; } continue; }
    if (c === "/" && nx === "*") {
      out += "  "; i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
        out += src[i] === "\n" ? "\n" : " "; i++;
      }
      out += "  "; i += 2; continue;
    }
    out += c; i++;
  }
  return out;
};

// Intención: una violación por identificador con segmento español, con sugerencia inglesa;
// qué falla si: un campo wire parece identificador → se excluye por posición de propiedad.
// Efecto: lista de violaciones con archivo/línea/palabra/sugerencia.
const checkSourceLen = (file: string, raw: string, dict: DictLen): ViolationLen[] => {
  const v: ViolationLen[] = [];
  const seen = new Set<string>(); // una violación por palabra+línea
  const src = stripLen(raw);
  const lines = src.split("\n");
  lines.forEach((ln, idx) => {
    const line = idx + 1;
    let m: RegExpExecArray | null;
    IDENT_RX_LEN.lastIndex = 0;
    while ((m = IDENT_RX_LEN.exec(ln))) {
      const ident = m[0];
      const at = m.index;
      if (KEEP_LEN.has(ident.toLowerCase())) continue;
      const prev = ln.slice(0, at);
      const next = ln.slice(at + ident.length);
      const isProp = prev.endsWith(".") || /^\s*[:?]/.test(next) || /:\s*$/.test(prev);
      if (TILDE_RX_LEN.test(ident)) {
        const key = line + ":tilde:" + ident;
        if (!seen.has(key)) {
          seen.add(key);
          v.push({ file, line, word: ident, suggestion: suggestLen(ident, dict) });
        }
        continue;
      }
      const low = ident.toLowerCase();
      // `import.meta` es sintaxis del lenguaje, no español.
      if (/import\.$/.test(prev) && low === "meta") continue;
      if (isProp && (WIRE_FIELDS_LEN.has(low) || (dict.has(low) && ident.includes("_")))) continue;
      const bad = segmentsLen(ident).find((s) => {
        const k = s.toLowerCase();
        if (/^\d+$/.test(k) || k.length <= 1) return false;
        if (KEEP_LEN.has(k)) return false;
        return dict.has(k);
      });
      if (bad) {
        const key = line + ":" + bad.toLowerCase() + ":" + ident;
        if (!seen.has(key)) {
          seen.add(key);
          v.push({ file, line, word: bad, suggestion: suggestLen(ident, dict) });
        }
      }
    }
  });
  return v;
};

const checkFileNameLen = (file: string, dict: DictLen): ViolationLen[] => {
  const base = file.split("/").pop() ?? file;
  const name = base.replace(/\.(test|spec)\.(ts|svelte)$/, "").replace(/\.(ts|svelte)$/, "");
  const ext = base.slice(name.length);
  const bad = segmentsLen(name).find((s) => {
    const k = s.toLowerCase();
    if (/^\d+$/.test(k) || k.length <= 1) return false;
    if (KEEP_LEN.has(k)) return false;
    return dict.has(k);
  });
  if (!bad) return [];
  return [{ file, line: 1, word: bad, suggestion: suggestLen(name, dict) + ext }];
};

const SCOPES_LEN = ["backend", "frontend/src", "scripts"];
const EXCL_LEN = [/node_modules/, /\/build\//, /\.svelte-kit\//, /drizzle\//, /scripts\/check.ts/];

const walkLen = async (dir: string, acc: string[]): Promise<void> => {
  const { readdir, stat } = await import("node:fs/promises");
  let entries: string[] = [];
  try { entries = await readdir(dir); } catch { return; }
  for (const e of entries) {
    const p = dir + "/" + e;
    if (EXCL_LEN.some((rx) => rx.test(p))) continue;
    let isDir = false;
    try { isDir = (await stat(p)).isDirectory(); } catch { continue; }
    if (isDir) {
      acc.push(p + "/"); // las carpetas también se verifican por nombre
      await walkLen(p, acc);
    } else if (/\.tsx?$/.test(p) || /\.svelte$/.test(p)) acc.push(p);
  }
};

// Expresiones {..} del markup (fuera de script/style): props y lógica de la vista también son código.
const braceExprsLen = (bare: string): string[] => {
  const out: string[] = [];
  let i = 0;
  while (i < bare.length) {
    if (bare[i] !== "{") { i++; continue; }
    let j = i + 1, depth = 1, q: string | null = null;
    while (j < bare.length && depth > 0) {
      const c = bare[j];
      if (q) {
        if (c === "\\") j++;
        else if (c === q) q = null;
      } else if (c === '"' || c === "'" || c === "`") q = c;
      else if (c === "{") depth++;
      else if (c === "}") depth--;
      j++;
    }
    if (depth === 0) out.push(bare.slice(i + 1, j - 1));
    i = j;
  }
  return out;
};

const extractLen = (file: string, raw: string): Array<[string, string]> => {
  if (!file.endsWith(".svelte")) return [[file, raw]];
  const parts: Array<[string, string]> = [];
  const rx = /<script[^>]*>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = rx.exec(raw))) parts.push([file + " <script>", m[1]]);
  const bare = raw.replace(/<script[\s\S]*?<\/script>/g, "\n").replace(/<style[\s\S]*?<\/style>/g, "\n");
  const exprs = braceExprsLen(bare);
  if (exprs.length > 0) parts.push([file + " {markup}", exprs.join("\n")]);
  return parts;
};

const checkTreeLen = async (root: string, dict: DictLen): Promise<ViolationLen[]> => {
  const { readFile } = await import("node:fs/promises");
  const { join, relative } = await import("node:path");
  const paths: string[] = [];
  for (const s of SCOPES_LEN) await walkLen(join(root, s), paths);
  const out: ViolationLen[] = [];
  for (const p of paths) {
    const rel = relative(root, p);
    if (p.endsWith("/")) {
      // Enmienda del dueño (INFRA-17): directorios bajo routes/ son URL, no se renombran.
      if (!rel.startsWith("frontend/src/routes/"))
        out.push(...checkFileNameLen("dir:" + rel.replace(/\/$/, ""), dict));
      continue;
    }
    if (EXCL_LEN.some((rx) => rx.test(p))) continue;
    // Enmienda del dueño (INFRA-17): los segmentos de URL bajo routes/ son
    // superficie de producto en español y no se renombran; los identificadores
    // dentro de esos archivos sí se verifican.
    if (!rel.startsWith("frontend/src/routes/")) out.push(...checkFileNameLen(rel, dict));
    const raw = await readFile(p, "utf8");
    for (const [name, code] of extractLen(rel, raw)) out.push(...checkSourceLen(name, code, dict));
  }
  return out;
};

const loadFromTasksLen = async (root: string): Promise<DictLen> => {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  // La tabla vive sola: antes estaba dentro de la bitácora de tareas, que se
  // iba a borrar y se llevaba puesto el verificador.
  let tabla: string;
  try {
    tabla = await readFile(join(root, "scripts/nombres-prohibidos.md"), "utf8");
  } catch {
    throw new Error("check-language: falta scripts/nombres-prohibidos.md");
  }
  return loadDictionaryLen(tabla);
};

const cmdLanguage = async (rest: string[]): Promise<void> => {
  const root = process.cwd();
  const args = rest;
  const dict = await loadFromTasksLen(root);
  const vs = await checkTreeLen(root, dict);
  // Ratchet: el CI solo falla ante español
  // NUEVO. `--write-baseline <path>` congela lo existente.
  // La clave es el término, no la ruta: al reorganizar carpetas (features y
  // rutas renombradas) cada archivo movido sumaba como deuda nueva aunque la
  // palabra fuera la misma. Contando términos, el renombrado no mueve la aguja.
  const keyOf = (x: { file: string; word: string }): string => x.word;
  if (args[0] === "--write-baseline" && args[1]) {
    const { writeFile } = await import("node:fs/promises");
    const lines = [...new Set(vs.map(keyOf))].sort();
    await writeFile(args[1], lines.join("\n") + "\n", "utf8");
    console.log(`check-language: baseline escrita (${lines.length} entradas)`);
    process.exit(0);
  }
  let fresh = vs;
  if (args[0] !== "--full") {
    const { readFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    try {
      const base = new Set(
        (await readFile(join(root, "scripts/check-language-baseline.txt"), "utf8"))
          .split("\n").map((l) => l.trim()).filter(Boolean)
      );
      fresh = vs.filter((x) => !base.has(keyOf(x)));
    } catch {
      // Sin baseline: se reporta todo (modo estricto local).
    }
  }
  for (const x of fresh) console.log(`${x.file}:${x.line}: ${x.word} (${x.suggestion})`);
  if (fresh.length > 0) { console.error(`check-language: ${fresh.length} violación(es) nueva(s) (${vs.length} totales)`); process.exit(1); }
  console.log("check-language: OK");
};

// ── layout (antes check-layout.ts) ──
type ViolationLay = { file: string; line: number; rule: string; text: string };

/** Peldaños de espaciado DIS-03 (unidades Tailwind sobre base 4px). */
const SPACING_STEPS_LAY = new Set([
	"0", "0.5", "1", "1.5", "2", "3", "4", "6", "8", "12", "16",
]);

/** Radios permitidos (tokens o Tailwind base). */
const RADIUS_OK_LAY = new Set(["xs", "sm", "md", "lg", "full", "none"]);

/**
 * Clases de espaciado (p/m + dirección) con valor fuera de la escala.
 * @param file Ruta; @param raw Contenido.
 * @returns Violaciones CA-03-01.
 */
const checkSpacingLay = (file: string, raw: string): ViolationLay[] => {
	const v: ViolationLay[] = [];
	const lines = raw.split("\n");
	lines.forEach((ln, idx) => {
		const t = ln.trim();
		if (!t || t.startsWith("*") || t.startsWith("//") || t.startsWith("<!--")) return;
		for (const m of t.matchAll(/\b[mp][trblxy]?-(\d+(?:\.\d+)?)\b/g)) {
			if (isIconZoneLay(file, m[0]!)) continue;
			if (!SPACING_STEPS_LAY.has(m[1]!))
				v.push({ file, line: idx + 1, rule: "CA-03-01:espaciado", text: m[0]! });
		}
	});
	return v;
};

/**
 * Radios fuera de los peldaños (rounded-*, salvo tokens).
 * @param file Ruta; @param raw Contenido.
 * @returns Violaciones CA-03-01.
 */
const checkRadiusLay = (file: string, raw: string): ViolationLay[] => {
	const v: ViolationLay[] = [];
	const lines = raw.split("\n");
	lines.forEach((ln, idx) => {
		const t = ln.trim();
		if (!t || t.startsWith("*") || t.startsWith("//") || t.startsWith("<!--")) return;
		for (const m of t.matchAll(/\brounded-([a-z0-9]+)\b/g)) {
			const size = m[1]!;
			if (["t", "r", "b", "l", "x", "y", "s", "e"].includes(size)) continue;
			if (!RADIUS_OK_LAY.has(size))
				v.push({ file, line: idx + 1, rule: "CA-03-01:radio", text: m[0]! });
		}
	});
	return v;
};

/**
 * Anchos máximos literales en componentes (usar tokens --container-*).
 * @param file Ruta; @param raw Contenido.
 * @returns Violaciones CA-03-01.
 */
const checkMaxWidthLay = (file: string, raw: string): ViolationLay[] => {
	const v: ViolationLay[] = [];
	const lines = raw.split("\n");
	lines.forEach((ln, idx) => {
		const t = ln.trim();
		if (!t || t.startsWith("*") || t.startsWith("//") || t.startsWith("<!--")) return;
		for (const m of t.matchAll(/\bmax-w-\[(\d+)(px|rem)\]/g)) {
			v.push({ file, line: idx + 1, rule: "CA-03-01:ancho", text: m[0]! });
		}
	});
	return v;
};

const SCOPES_LAY = ["frontend/src"];
const EXCL_LAY = [/node_modules/, /\/build\//, /\.svelte-kit\//, /features\/carpeta\//, /routes\/carpeta\//, /\/diagramas\//];

/** Excepción documentada: SearchField pl-10 = zona de icono 40px (DIS-31 manda 40px). */
const isIconZoneLay = (file: string, text: string): boolean =>
	file.endsWith("design-system/primitives/SearchField.svelte") && text === "pl-10";

/**
 * Recorre el alcance y devuelve violaciones DIS-03.
 * @param root Raíz del repo.
 * @returns Violaciones de los 3 checks.
 */
const checkTreeLay = async (root: string): Promise<ViolationLay[]> => {
	const { readFile, readdir } = await import("node:fs/promises");
	const { join } = await import("node:path");
	const out: ViolationLay[] = [];
	const files: string[] = [];
	const walkLay = async (dir: string): Promise<void> => {
		let entries: Array<{ name: string; isDirectory(): boolean }> = [];
		try {
			entries = await readdir(dir, { withFileTypes: true });
		} catch { return; }
		for (const e of entries) {
			const p = dir + "/" + e.name;
			if (EXCL_LAY.some((rx) => rx.test(p))) continue;
			if (e.isDirectory()) await walkLay(p);
			else if (/\.svelte$/.test(p)) files.push(p);
		}
	};
	for (const s of SCOPES_LAY) await walkLay(join(root, s));
	for (const f of files) {
		const raw = await readFile(f, "utf8");
		out.push(...checkSpacingLay(f, raw));
		out.push(...checkRadiusLay(f, raw));
		out.push(...checkMaxWidthLay(f, raw));
	}
	return out;
};

const cmdLayout = async (rest: string[]): Promise<void> => {
	const root = process.cwd();
	const vs = await checkTreeLay(root);
	for (const x of vs) console.log(`${x.file}:${x.line}: ${x.rule} ${x.text}`);
	if (vs.length > 0) {
		console.error(`check-layout: ${vs.length} violación(es)`);
		process.exit(1);
	}
	console.log("check-layout: OK");
};

// ── typography (antes check-typography.ts) ──
type ViolationTip = { file: string; line: number; rule: string; text: string };

const MAX_WOFF2_TIP = 60 * 1024;

/** WOFF2 exigidos por DIS-02 (latin + latin-ext). */
const REQUIRED_FONTS_TIP = [
	"figtree-400-latin.woff2",
	"figtree-400-latin-ext.woff2",
	"figtree-500-latin.woff2",
	"figtree-500-latin-ext.woff2",
	"figtree-600-latin.woff2",
	"figtree-600-latin-ext.woff2",
	"figtree-700-latin.woff2",
	"figtree-700-latin-ext.woff2",
	"fraunces-500-latin.woff2",
	"fraunces-500-latin-ext.woff2",
	"fraunces-600-latin.woff2",
	"fraunces-600-latin-ext.woff2",
	"fraunces-700-latin.woff2",
	"fraunces-700-latin-ext.woff2",
];

/** Peldaños de la escala DIS-02 (px). */
const SCALE_PX_TIP = [48, 34, 26, 21, 18, 16, 14, 13, 12];

/**
 * Verifica archivos de fuente: existencia y peso <60KB.
 * @param dir Directorio static/fonts con tamaños por nombre.
 * @returns Violaciones CA-02-01.
 */
const checkFontFilesTip = (sizes: Map<string, number>): ViolationTip[] => {
	const v: ViolationTip[] = [];
	for (const name of REQUIRED_FONTS_TIP) {
		const size = sizes.get(name);
		if (size === undefined)
			v.push({ file: "frontend/static/fonts", line: 1, rule: "CA-02-01:falta:" + name, text: name });
		else if (size > MAX_WOFF2_TIP)
			v.push({ file: "frontend/static/fonts/" + name, line: 1, rule: "CA-02-01:peso", text: `${name} ${size}B` });
	}
	return v;
};

/**
 * Verifica preload de los críticos y font-display swap en el CSS.
 * @param html Contenido de app.html.
 * @param css Contenido de app.css.
 * @returns Violaciones CA-02-01.
 */
const checkFontLoadingTip = (html: string, css: string): ViolationTip[] => {
	const v: ViolationTip[] = [];
	for (const crit of ["figtree-400-latin.woff2", "fraunces-600-latin.woff2"]) {
		if (!html.includes(crit))
			v.push({ file: "frontend/src/app.html", line: 1, rule: "CA-02-01:preload", text: crit });
	}
	if (!css.includes("font-display: swap") && !css.includes("font-display:swap"))
		v.push({ file: "frontend/src/app.css", line: 1, rule: "CA-02-01:swap", text: "sin font-display: swap" });
	return v;
};

/**
 * Familias literales fuera de @font-face y del documento de la carpeta.
 * @param file Ruta; @param raw Contenido sin comentarios de código.
 * @returns Violaciones CA-02-02.
 */
const checkFontFamilyTip = (file: string, raw: string): ViolationTip[] => {
	const v: ViolationTip[] = [];
	// La carpeta y sus láminas son documento impreso: eligen tipografía a
	// propósito (Times en la lámina de figuras), no la escala de la interfaz.
	if (file.includes("features/carpeta/") || file.includes("routes/carpeta/") || file.includes("/diagramas/") || file.endsWith("app.css")) return v;
	const lines = raw.split("\n");
	lines.forEach((ln, idx) => {
		const t = ln.trim();
		if (!t || t.startsWith("*") || t.startsWith("//") || t.startsWith("<!--")) return;
		const m = t.match(/font-family\s*:\s*([^;}]+)/);
		if (m && !m[1]!.includes("var(--font-"))
			v.push({ file, line: idx + 1, rule: "CA-02-02:literal", text: t.slice(0, 80) });
	});
	return v;
};

/**
 * Tamaños de fuente fuera de la escala o bajo 12px (px/rem en clases y estilos).
 * @param file Ruta; @param raw Contenido.
 * @returns Violaciones CA-02-04.
 */
const checkFontSizesTip = (file: string, raw: string): ViolationTip[] => {
	const v: ViolationTip[] = [];
	if (file.includes("features/carpeta/") || file.includes("/diagramas/")) return v;
	const lines = raw.split("\n");
	lines.forEach((ln, idx) => {
		const t = ln.trim();
		if (!t || t.startsWith("*") || t.startsWith("//") || t.startsWith("<!--")) return;
		for (const m of t.matchAll(/text-\[(\d+(?:\.\d+)?)px\]/g)) {
			const px = Number(m[1]);
			if (!SCALE_PX_TIP.includes(px))
				v.push({ file, line: idx + 1, rule: "CA-02-04:escala", text: `text-[${m[1]}px]` });
		}
		for (const m of t.matchAll(/font-size\s*:\s*(\d+(?:\.\d+)?)(px|rem)/g)) {
			const px = m[2] === "rem" ? Number(m[1]) * 16 : Number(m[1]);
			if (px < 12 || !SCALE_PX_TIP.includes(Math.round(px)))
				v.push({ file, line: idx + 1, rule: "CA-02-04:escala", text: `font-size: ${m[1]}${m[2]}` });
		}
	});
	return v;
};

const SCOPES_TIP = ["frontend/src"];
const EXCL_TIP = [/node_modules/, /\/build\//, /\.svelte-kit\//];

/**
 * Recorre el alcance y devuelve violaciones DIS-02.
 * @param root Raíz del repo.
 * @returns Violaciones de los 3 checks.
 */
const checkTreeTip = async (root: string): Promise<ViolationTip[]> => {
	const { readFile, readdir, stat } = await import("node:fs/promises");
	const { join } = await import("node:path");
	const out: ViolationTip[] = [];
	try {
		const names = await readdir(join(root, "frontend/static/fonts"));
		const sizes = new Map<string, number>();
		for (const n of names) {
			try {
				sizes.set(n, (await stat(join(root, "frontend/static/fonts", n))).size);
			} catch { /* roto: se reporta como falta */ }
		}
		out.push(...checkFontFilesTip(sizes));
	} catch {
		out.push({ file: "frontend/static/fonts", line: 1, rule: "CA-02-01:dir", text: "sin static/fonts" });
	}
	try {
		const html = await readFile(join(root, "frontend/src/app.html"), "utf8");
		const css = await readFile(join(root, "frontend/src/app.css"), "utf8");
		out.push(...checkFontLoadingTip(html, css));
	} catch { /* sin app.html/css: ya fallan otros checks */ }
	const files: string[] = [];
	const walkTip = async (dir: string): Promise<void> => {
		let entries: Array<{ name: string; isDirectory(): boolean }> = [];
		try {
			entries = await readdir(dir, { withFileTypes: true });
		} catch { return; }
		for (const e of entries) {
			const p = dir + "/" + e.name;
			if (EXCL_TIP.some((rx) => rx.test(p))) continue;
			if (e.isDirectory()) await walkTip(p);
			else if (/\.svelte$/.test(p) || /(?<!\.test)\.ts$/.test(p)) files.push(p);
		}
	};
	for (const s of SCOPES_TIP) await walkTip(join(root, s));
	for (const f of files) {
		const raw = await readFile(f, "utf8");
		out.push(...checkFontFamilyTip(f, raw));
		out.push(...checkFontSizesTip(f, raw));
	}
	return out;
};

const cmdTypography = async (rest: string[]): Promise<void> => {
	const root = process.cwd();
	const vs = await checkTreeTip(root);
	for (const x of vs) console.log(`${x.file}:${x.line}: ${x.rule} ${x.text}`);
	if (vs.length > 0) {
		console.error(`check-typography: ${vs.length} violación(es)`);
		process.exit(1);
	}
	console.log("check-typography: OK");
};

// ── jsdoc (antes check-jsdoc.ts) ──
type ViolationDoc = { file: string; line: number; symbol: string };

const checkSourceDoc = (file: string, raw: string): ViolationDoc[] => {
  const v: ViolationDoc[] = [];
  const lines = raw.split("\n");
  lines.forEach((ln, idx) => {
    const t = ln.trim();
    if (!t.startsWith("export ")) return;
    // Re-exports (export * / export {x}) no exigen JSDoc propio.
    if (/^export\s*(\*|\{)/.test(t)) return;
    const m = t.match(/^export\s+(?:async\s+)?(?:(?:const|let|var|type)\s+)?(?:default\s+)?([A-Za-z_$][\w$]*)/);
    if (!m) return;
    if (m[1] === "default" || m[1] === "from") return;
    // El /** debe cerrar */ dentro de las 3 líneas previas al export.
    const prevLines = lines.slice(Math.max(0, idx - 3), idx).join("\n");
    const prev = lines.slice(Math.max(0, idx - 4), idx).join("\n");
    if (/\*\//.test(prevLines) && /\/\*\*/.test(prev)) return;
    v.push({ file, line: idx + 1, symbol: m[1] });
  });
  return v;
};

const SCOPES_DOC = ["backend/src", "frontend/src/lib"];
const EXCL_DOC = [/node_modules/, /\/build\//, /\.svelte-kit\//];

const walkDoc = async (dir: string, acc: string[]): Promise<void> => {
  const { readdir } = await import("node:fs/promises");
  let entries: any[] = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = dir + "/" + e.name;
    if (EXCL_DOC.some((rx) => rx.test(p))) continue;
    if (e.isDirectory()) await walkDoc(p, acc);
    else if (/\.tsx?$/.test(p) || /\.svelte$/.test(p)) acc.push(p);
  }
};

const extractDoc = (file: string, raw: string): Array<[string, string]> => {
  if (!file.endsWith(".svelte")) return [[file, raw]];
  const parts: Array<[string, string]> = [];
  const rx = /<script[^>]*>([\s\S]*?)<\/script>/g;
  let m;
  // Sin <script>: igual revisar (puede tener export en module context raro) → no.
  let found = false;
  while ((m = rx.exec(raw))) { found = true; parts.push([file + " <script>", m[1]]); }
  if (!found) return [];
  return parts;
};

const checkTreeDoc = async (root: string): Promise<ViolationDoc[]> => {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const files: string[] = [];
  for (const s of SCOPES_DOC) await walkDoc(join(root, s), files);
  const out: ViolationDoc[] = [];
  for (const f of files) {
    if (EXCL_DOC.some((rx) => rx.test(f))) continue;
    const raw = await readFile(f, "utf8");
    for (const [name, code] of extractDoc(f, raw)) out.push(...checkSourceDoc(name, code));
  }
  return out;
};

const cmdJsdoc = async (rest: string[]): Promise<void> => {
  const root = process.cwd();
  const vs = await checkTreeDoc(root);
  for (const x of vs) console.log(`${x.file}:${x.line}: ${x.symbol} sin JSDoc`);
  if (vs.length > 0) { console.error(`check-jsdoc: ${vs.length} símbolo(s) sin JSDoc`); process.exit(1); }
  console.log("check-jsdoc: OK");
};

// ── modularity (antes check-modularity.ts) ──

/** Raíz de módulos y prefijo de importación con el que se cruza la frontera. */
const ROOTS_MOD = [
	{ dir: 'frontend/src/lib/features', prefix: 'features/' },
	{ dir: 'backend/src/api/modules', prefix: 'modules/' },
] as const;

const IMPORT_RE_MOD = /(?:import|export)\s[^'"]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)/g;

/** Junta todos los archivos fuente bajo un directorio. */
const listarFuentesMod = (dir: string): string[] => {
	const out: string[] = [];
	for (const entry of readdirSync(dir)) {
		const full = join(dir, entry);
		if (statSync(full).isDirectory()) out.push(...listarFuentesMod(full));
		else if (/\.(ts|svelte)$/.test(entry) && !entry.endsWith('.test.ts')) out.push(full);
	}
	return out;
};

/** Resuelve a qué módulo pertenece una importación, o null si no cruza módulos. */
const moduloDestinoMod = (importPath: string, prefix: string): string | null => {
	const idx = importPath.indexOf(prefix);
	if (idx === -1) return null;
	const rest = importPath.slice(idx + prefix.length);
	const mod = rest.split('/')[0];
	return mod && mod !== '' ? mod : null;
};

/**
 * Revisa que las importaciones entre módulos pasen solo por `index.ts`.
 * Devuelve la lista de violacionesMod `origen → importado`.
 */
const revisarModularidadMod = (repoRoot: string): string[] => {
	const violacionesMod: string[] = [];
	for (const { dir, prefix } of ROOTS_MOD) {
		const base = join(repoRoot, dir);
		for (const file of listarFuentesMod(base)) {
			const modOrigen = relative(base, file).split('/')[0];
			const contenido = readFileSync(file, 'utf8');
			for (const m of contenido.matchAll(IMPORT_RE_MOD)) {
				const importPath = m[1] ?? m[2];
				if (!importPath) continue;
				const modDest = moduloDestinoMod(importPath, prefix);
				if (!modDest || modDest === modOrigen) continue;
				const dentro = importPath.slice(importPath.indexOf(prefix) + prefix.length);
				if (dentro === modDest || dentro === `${modDest}/index` || dentro.startsWith(`${modDest}/index.`)) continue;
				violacionesMod.push(`${relative(repoRoot, file)} → ${importPath}`);
			}
		}
	}
	return violacionesMod;
};

const cmdModularity = async (): Promise<void> => {
const raizMod = process.cwd();
const violacionesMod = revisarModularidadMod(raizMod);
if (violacionesMod.length > 0) {
	console.error(`Modularidad: ${violacionesMod.length} importación(es) interna(s) entre módulos (solo index.ts):`);
	for (const v of violacionesMod) console.error(`  ${v}`);
	process.exit(1);
}
console.log('Modularidad: OK (index.ts).');
};

/**
 * Intención: la propiedad Drizzle es el camelCase de su columna SQL, así que
 * `tipoCuenta: text('tipo_cuenta')` y no `accountType`. Qué falla si: alguien
 * declara una columna nueva con el nombre en inglés. Efecto: sale con 1 y
 * lista los pares desalineados.
 */
const cmdSchema = async (): Promise<void> => {
	const raiz = process.cwd();
	const camel = (col: string): string => {
		const p = col.split('_');
		return p[0] + p.slice(1).map((x) => x[0].toUpperCase() + x.slice(1)).join('');
	};
	const malos: string[] = [];
	for (const archivo of new Bun.Glob('backend/src/schema/*.ts').scanSync({ cwd: raiz })) {
		const texto = await Bun.file(`${raiz}/${archivo}`).text();
		for (const m of texto.matchAll(/^\t(\w+): \w+\('([a-z_0-9]+)'/gm)) {
			const [, prop, col] = m;
			if (prop !== camel(col)) malos.push(`${archivo}: ${prop} debería ser ${camel(col)} (columna '${col}')`);
		}
	}
	if (malos.length) {
		console.error(`check-schema: ${malos.length} propiedad(es) fuera de alineación`);
		for (const m of malos) console.error(`  ${m}`);
		process.exit(1);
	}
	console.log('check-schema: OK (propiedad = camelCase de la columna)');
};

/** Subcomandos disponibles. */
const CMDS: Record<string, (rest: string[]) => Promise<void>> = {
	estilo: cmdStyle,
	lenguaje: cmdLanguage,
	diseno: cmdDesign,
	tipografia: cmdTypography,
	layout: cmdLayout,
	jsdoc: cmdJsdoc,
	modularidad: cmdModularity,
	esquema: cmdSchema
};

const cmd = Bun.argv[2];
const run = CMDS[cmd];
if (!run) {
	console.error(`uso: bun scripts/check.ts <${Object.keys(CMDS).join('|')}> [--full]`);
	process.exit(1);
}
await run(Bun.argv.slice(3));
