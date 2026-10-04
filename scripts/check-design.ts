// TYPE: Functional
// ROLE: Verificación DIS-01 de paleta y tokens de color (5 CA).
// RESPONSIBILITY: Reportar colores literales, tokens inexistentes, contrastes y derivas seed/cinta.
// MAIN OPERATION: checkTree recorre el alcance y devuelve violaciones; exit 1 si hay.

export type Violation = { file: string; line: number; rule: string; text: string };

/** Prefijos de color que distinguen un token de color de un tamaño/borde. */
const COLOR_PREFIX = /^(ink|paper|field|brand|on-brand|on-senal|senal|caution|success|warning|danger|info|scrim|corcho|marco|disabled)(-|$)/;

/** Archivos donde los literales de color están permitidos (fuente de tokens o generados). */
const isTokenFile = (file: string): boolean =>
  file.endsWith("frontend/src/app.css") ||
  file.endsWith("design-system/tokens.ts") ||
  file.endsWith("features/posts/note-palette.ts") ||
  file.includes("features/carpeta/") ||
  file.includes("routes/carpeta/") ||
  file.includes("/diagramas/") ||
  file.endsWith("backend/src/api/docs.ts"); // espejo del tema en Scalar (fondo paper, acento brand)

/** Reemplaza solo comentarios (línea, bloque y HTML) por espacios; los strings se conservan (las clases viven en atributos). */
export const stripComments = (src: string): string => {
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
export const strip = (src: string): string => {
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
export const normHex = (h: string): string | null => {
  const s = h.toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(s)) return "#" + s[1]! + s[1]! + s[2]! + s[2]! + s[3]! + s[3]!;
  if (/^#[0-9a-f]{6}$/.test(s)) return s;
  return null;
};

/** Luminancia relativa WCAG 2.x de un hex #rrggbb (0–1). */
export const luminancia = (hex: string): number => {
  const c = [1, 3, 5].map((j) => {
    const v = parseInt(hex.slice(j, j + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!;
};

/** Ratio de contraste WCAG entre dos hex (1–21). */
export const contraste = (a: string, b: string): number => {
  const pair = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (pair[0]! + 0.05) / (pair[1]! + 0.05);
};

/**
 * Intención: CA-01-01 — ningún literal de color fuera de archivos de tokens;
 * qué falla si: un hex en comentario/string parece código → se opaca antes del regex.
 * Efecto: violaciones con archivo/línea/regla.
 */
export const checkLiterals = (file: string, raw: string): Violation[] => {
  if (isTokenFile(file)) return [];
  // Estilos con <style> sí cuentan; el resto del .svelte también (clases inline con style="color:#...").
  const src = stripComments(raw);
  const v: Violation[] = [];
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
export const parseTokens = (css: string): Map<string, string> => {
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
      const n = normHex(hex[0]);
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
export const checkTokenClasses = (file: string, raw: string, tokens: Set<string>): Violation[] => {
  if (file.endsWith("app.css")) return [];
  const src = stripComments(raw);
  const v: Violation[] = [];
  const rx = /(?:bg|text|border)-([a-z0-9][a-z0-9_-]*)/g;
  const lines = src.split("\n");
  lines.forEach((ln, idx) => {
    let m: RegExpExecArray | null;
    rx.lastIndex = 0;
    while ((m = rx.exec(ln))) {
      const tok = m[1]!.split("/")[0]!;
      if (!tok.includes("-")) continue; // talle o base sin escala (border-2, text-ink): no es referencia a token
      if (!COLOR_PREFIX.test(tok)) continue;
      if (!tokens.has(tok)) v.push({ file, line: idx + 1, rule: "CA-01-03:token-inexistente:" + tok, text: ln.trim().slice(0, 120) });
    }
  });
  return v;
};

/** Pares texto/fondo exigidos por CA-01-02 (AA 4.5 texto) y CA-01-04 (3 UI). */
export const paresContraste = (): Array<{ fg: string; bg: string; min: number; rule: string }> => {
  const papeles = ["venta_oferta", "objetos_perdidos", "alerta_reporte", "ayuda_mutua", "propuesta", "servicio", "lugares"];
  const out: Array<{ fg: string; bg: string; min: number; rule: string }> = [
    { fg: "ink-900", bg: "paper", min: 4.5, rule: "CA-01-02" },
    { fg: "on-brand", bg: "brand", min: 4.5, rule: "CA-01-02" },
  ];
  for (const p of papeles) out.push({ fg: "ink-900", bg: "papel-" + p, min: 4.5, rule: "CA-01-02" });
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
export const checkContrastes = (tokens: Map<string, string>): Violation[] => {
  const v: Violation[] = [];
  for (const p of paresContraste()) {
    const fg = tokens.get(p.fg);
    const bg = tokens.get(p.bg);
    if (!fg || !bg) {
      v.push({ file: "frontend/src/app.css", line: 1, rule: p.rule + ":token-faltante:" + (!fg ? p.fg : p.bg), text: `${p.fg} sobre ${p.bg}: token sin valor hex` });
      continue;
    }
    const r = contraste(fg, bg);
    if (r < p.min) v.push({ file: "frontend/src/app.css", line: 1, rule: `${p.rule}:contraste:${p.fg}/${p.bg}`, text: `${p.fg} sobre ${p.bg}: ${r.toFixed(2)} < ${p.min}` });
  }
  return v;
};

/** Parsea accent_hex por slug desde el seed del backend. */
export const parseSeedAccents = (seed: string): Map<string, string> => {
  const out = new Map<string, string>();
  const rx = /slug:\s*'([^']+)'[^}]*?accent_hex:\s*'([^']+)'/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(seed))) {
    const n = normHex(m[2]!);
    if (n) out.set(m[1]!, n);
  }
  return out;
};

/** Parsea PAPELES_CATALOGO slug → cinta desde note-palette.ts (por posición, sin nombrar claves). */
export const parseCintas = (palette: string): Map<string, string> => {
  const out = new Map<string, string>();
  const rx = /(\w+):\s*\{\s*\w+:\s*'([^']+)'\s*,\s*\w+:\s*'([^']+)'/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(palette))) {
    const n = normHex(m[3]!);
    if (n) out.set(m[1]!, n);
  }
  return out;
};

/**
 * Intención: CA-01-05 — el accent_hex del seed coincide con la cinta del papelito;
 * qué falla si: se compara con mayúsculas distintas → se normaliza a minúsculas.
 * Efecto: una violación por categoría divergente.
 */
export const checkCintas = (seed: Map<string, string>, cintas: Map<string, string>): Violation[] => {
  const v: Violation[] = [];
  for (const [slug, acc] of seed) {
    const cinta = cintas.get(slug);
    if (!cinta) {
      v.push({ file: "frontend/src/lib/features/posts/note-palette.ts", line: 1, rule: "CA-01-05:cinta-faltante:" + slug, text: `sin cinta para ${slug}` });
    } else if (cinta !== acc) {
      v.push({ file: "frontend/src/lib/features/posts/note-palette.ts", line: 1, rule: "CA-01-05:deriva:" + slug, text: `${slug}: seed ${acc} != cinta ${cinta}` });
    }
  }
  return v;
};

const SCOPES = ["frontend/src", "backend/src", "shared/src", "scripts"];
const EXCLUDE = [/node_modules/, /\/build\//, /\.svelte-kit\//, /drizzle\//, /\.test\./, /check-design/];

const walk = async (dir: string, acc: string[]): Promise<void> => {
  const { readdir } = await import("node:fs/promises");
  let entries: any[] = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = dir + "/" + e.name;
    if (EXCLUDE.some((rx) => rx.test(p))) continue;
    if (e.isDirectory()) await walk(p, acc);
    else if (/\.(ts|svelte|css)$/.test(p)) acc.push(p);
  }
};

/** Recorre el árbol y aplica los 5 CA de DIS-01. */
export const checkTree = async (root: string): Promise<Violation[]> => {
  const { readFile } = await import("node:fs/promises");
  const { join, relative } = await import("node:path");
  const files: string[] = [];
  for (const s of SCOPES) await walk(join(root, s), files);
  const out: Violation[] = [];
  let css = "";
  try { css = await readFile(join(root, "frontend/src/app.css"), "utf8"); } catch { /* sin tokens */ }
  const tokens = parseTokens(css);
  const names = new Set(tokens.keys());
  for (const f of files) {
    const rel = relative(root, f);
    const raw = await readFile(f, "utf8");
    out.push(...checkLiterals(rel, raw).map((x) => ({ ...x, file: f })));
    if (/\.(svelte|ts)$/.test(f)) out.push(...checkTokenClasses(rel, raw, names).map((x) => ({ ...x, file: f })));
  }
  out.push(...checkContrastes(tokens));
  try {
    const seed = await readFile(join(root, "backend/src/scripts/seed.ts"), "utf8");
    const pal = await readFile(join(root, "frontend/src/lib/features/posts/note-palette.ts"), "utf8");
    out.push(...checkCintas(parseSeedAccents(seed), parseCintas(pal)));
  } catch { /* seed o paleta ausentes: no se juzga */ }
  return out;
};

if (import.meta.main) {
  const root = process.cwd();
  const vs = await checkTree(root);
  for (const x of vs) console.log(`${x.file}:${x.line}: ${x.rule}: ${x.text}`);
  if (vs.length > 0) { console.error(`check-design: ${vs.length} violación(es)`); process.exit(1); }
  console.log("check-design: OK");
}
