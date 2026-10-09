// TYPE: Functional
// ROLE: Verificación RC-04 del idioma del código (INFRA-17).
// RESPONSIBILITY: Rechazar identificadores y nombres de archivo en español según el 97.
// MAIN OPERATION: checkTree recorre el alcance y devuelve violaciones; exit 1 si hay.

export type Violation = { file: string; line: number; word: string; suggestion: string };
export type Dict = Map<string, string>; // segmento en minúsculas → equivalente inglés

// Decisión del dueño (card 97): el código va en inglés pero el contrato wire
// (JSON/DB en snake_case) se mantiene; por eso las propiedades de objeto que
// sean campos wire conocidos no se reportan como identificadores.
export const WIRE_FIELDS = new Set([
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
  "persistente", "terminos_aceptados", "terminos_version", "terminosversion",
  "email_verificado",
  "canal", "resolver", "crear",
]);

// Identificadores de la lista «Se mantienen» del 97: nunca son violación.
export const KEEP = new Set([
  "posta_sid", "shell", "authlayout", "logo", "claim", "spam", "slug",
  "paper", "ink", "brand", "field", "scrim",
]);

// Segmentos de la tabla que son palabras inglesas válidas: partir una entrada
// compuesta (ej: `email_verificado`, `limpiarTokens`) no los vuelve rechazo.
export const ENGLISH_PARTS = new Set([
  "id", "user", "users", "input", "password", "email", "token", "tokens", "visible",
  "admin", "key", "value", "type", "name", "code", "data", "list", "role",
  "version", "text", "title", "photo", "group", "message", "label", "icon",
]);

const TILDE_RX = /[áéíóúüñÁÉÍÓÚÜÑ]/;
const IDENT_RX = /[A-Za-z_$áéíóúüñÁÉÍÓÚÜÑ][\w$áéíóúüñÁÉÍÓÚÜÑ]*/g;

// Parte por camelCase, snake_case y kebab-case.
export const segments = (ident: string): string[] =>
  ident
    .split(/[_$\-]+/)
    .flatMap((p) => p.split(/(?<=[a-záéíóúüñ])(?=[A-ZÁÉÍÓÚÜÑ])|(?<=[A-ZÁÉÍÓÚÜÑ])(?=[A-ZÁÉÍÓÚÜÑ][a-záéíóúüñ])/))
    .filter((s) => s.length > 0);

// Lee la lista de rechazo desde tasks.md: celdas con backticks de la primera
// columna de cada tabla markdown entre CARD-START id=97 y CARD-END.
export const loadDictionary = (tasks: string): Dict => {
  const start = tasks.indexOf("CARD-START id=97");
  const end = tasks.indexOf("CARD-END id=97");
  if (start < 0 || end < 0 || end < start)
    throw new Error("check-language: no se pudo parsear tasks.md (bloque 97 no encontrado)");
  const block = tasks.slice(start, end);
  const dict: Dict = new Map();
  for (const line of block.split("\n")) {
    const m = line.match(/^\s*\|([^|]+)\|([^|]+)\|/);
    if (!m || /Español/.test(m[1])) continue;
    const es = m[1].match(/`([^`]+)`/);
    const en = m[2].match(/`([^`]+)`/);
    if (!es || !en) continue;
    // Clave por segmento (minúsculas) y también forma completa para snake_case.
    const full = es[1].trim().toLowerCase();
    const parts = segments(es[1].trim());
    const compound = parts.length > 1;
    for (const s of parts) {
      const k = s.toLowerCase();
      // Entrada compuesta: el segmento solo vale si es largo y no es inglés.
      // (Sin esto, `esAdmin` aportaría `es`, y `label_es` ya es wire.)
      if (compound && (k.length < 3 || ENGLISH_PARTS.has(k))) continue;
      if (ENGLISH_PARTS.has(k)) continue;
      if (!dict.has(k)) dict.set(k, en[1].trim());
    }
    if (!dict.has(full)) dict.set(full, en[1].trim());
  }
  if (dict.size === 0)
    throw new Error("check-language: no se pudo parsear tasks.md (0 entradas en el bloque 97)");
  return dict;
};

// Traduce un identificador al inglés segmento por segmento (conserva estilo).
export const suggest = (ident: string, dict: Dict): string => {
  const isSnake = ident.includes("_");
  const parts = segments(ident);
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
    out += c; i++;
  }
  return out;
};

// Intención: una violación por identificador con segmento español, con sugerencia inglesa;
// qué falla si: un campo wire parece identificador → se excluye por posición de propiedad.
// Efecto: lista de violaciones con archivo/línea/palabra/sugerencia.
export const checkSource = (file: string, raw: string, dict: Dict): Violation[] => {
  const v: Violation[] = [];
  const seen = new Set<string>(); // una violación por palabra+línea
  const src = strip(raw);
  const lines = src.split("\n");
  lines.forEach((ln, idx) => {
    const line = idx + 1;
    let m: RegExpExecArray | null;
    IDENT_RX.lastIndex = 0;
    while ((m = IDENT_RX.exec(ln))) {
      const ident = m[0];
      const at = m.index;
      if (KEEP.has(ident.toLowerCase())) continue;
      const prev = ln.slice(0, at);
      const next = ln.slice(at + ident.length);
      const isProp = prev.endsWith(".") || /^\s*[:?]/.test(next) || /:\s*$/.test(prev);
      if (TILDE_RX.test(ident)) {
        const key = line + ":tilde:" + ident;
        if (!seen.has(key)) {
          seen.add(key);
          v.push({ file, line, word: ident, suggestion: suggest(ident, dict) });
        }
        continue;
      }
      const low = ident.toLowerCase();
      // `import.meta` es sintaxis del lenguaje, no español.
      if (/import\.$/.test(prev) && low === "meta") continue;
      if (isProp && (WIRE_FIELDS.has(low) || (dict.has(low) && ident.includes("_")))) continue;
      const bad = segments(ident).find((s) => {
        const k = s.toLowerCase();
        if (/^\d+$/.test(k) || k.length <= 1) return false;
        if (KEEP.has(k)) return false;
        return dict.has(k);
      });
      if (bad) {
        const key = line + ":" + bad.toLowerCase() + ":" + ident;
        if (!seen.has(key)) {
          seen.add(key);
          v.push({ file, line, word: bad, suggestion: suggest(ident, dict) });
        }
      }
    }
  });
  return v;
};

export const checkFileName = (file: string, dict: Dict): Violation[] => {
  const base = file.split("/").pop() ?? file;
  const name = base.replace(/\.(test|spec)\.(ts|svelte)$/, "").replace(/\.(ts|svelte)$/, "");
  const ext = base.slice(name.length);
  const bad = segments(name).find((s) => {
    const k = s.toLowerCase();
    if (/^\d+$/.test(k) || k.length <= 1) return false;
    if (KEEP.has(k)) return false;
    return dict.has(k);
  });
  if (!bad) return [];
  return [{ file, line: 1, word: bad, suggestion: suggest(name, dict) + ext }];
};

const SCOPES = ["backend", "frontend/src", "scripts"];
const EXCLUDE = [/node_modules/, /\/build\//, /\.svelte-kit\//, /drizzle\//, /check-language/];

const walk = async (dir: string, acc: string[]): Promise<void> => {
  const { readdir, stat } = await import("node:fs/promises");
  let entries: string[] = [];
  try { entries = await readdir(dir); } catch { return; }
  for (const e of entries) {
    const p = dir + "/" + e;
    if (EXCLUDE.some((rx) => rx.test(p))) continue;
    let isDir = false;
    try { isDir = (await stat(p)).isDirectory(); } catch { continue; }
    if (isDir) {
      acc.push(p + "/"); // las carpetas también se verifican por nombre
      await walk(p, acc);
    } else if (/\.tsx?$/.test(p) || /\.svelte$/.test(p)) acc.push(p);
  }
};

// Expresiones {..} del markup (fuera de script/style): props y lógica de la vista también son código.
const braceExprs = (bare: string): string[] => {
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

const extractScripts = (file: string, raw: string): Array<[string, string]> => {
  if (!file.endsWith(".svelte")) return [[file, raw]];
  const parts: Array<[string, string]> = [];
  const rx = /<script[^>]*>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = rx.exec(raw))) parts.push([file + " <script>", m[1]]);
  const bare = raw.replace(/<script[\s\S]*?<\/script>/g, "\n").replace(/<style[\s\S]*?<\/style>/g, "\n");
  const exprs = braceExprs(bare);
  if (exprs.length > 0) parts.push([file + " {markup}", exprs.join("\n")]);
  return parts;
};

export const checkTree = async (root: string, dict: Dict): Promise<Violation[]> => {
  const { readFile } = await import("node:fs/promises");
  const { join, relative } = await import("node:path");
  const paths: string[] = [];
  for (const s of SCOPES) await walk(join(root, s), paths);
  const out: Violation[] = [];
  for (const p of paths) {
    const rel = relative(root, p);
    if (p.endsWith("/")) {
      // Enmienda del dueño (INFRA-17): directorios bajo routes/ son URL, no se renombran.
      if (!rel.startsWith("frontend/src/routes/"))
        out.push(...checkFileName("dir:" + rel.replace(/\/$/, ""), dict));
      continue;
    }
    if (EXCLUDE.some((rx) => rx.test(p))) continue;
    // Enmienda del dueño (INFRA-17): los segmentos de URL bajo routes/ son
    // superficie de producto en español y no se renombran; los identificadores
    // dentro de esos archivos sí se verifican.
    if (!rel.startsWith("frontend/src/routes/")) out.push(...checkFileName(rel, dict));
    const raw = await readFile(p, "utf8");
    for (const [name, code] of extractScripts(rel, raw)) out.push(...checkSource(name, code, dict));
  }
  return out;
};

export const loadFromTasks = async (root: string): Promise<Dict> => {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  let tasks: string;
  try {
    tasks = await readFile(join(root, "tasks.md"), "utf8");
  } catch {
    throw new Error("check-language: no se pudo leer tasks.md");
  }
  return loadDictionary(tasks);
};

if (import.meta.main) {
  const root = process.cwd();
  const args = process.argv.slice(2);
  const dict = await loadFromTasks(root);
  const vs = await checkTree(root, dict);
  // Ratchet (enmienda INFRA-17 en tasks.md): el CI solo falla ante español
  // NUEVO. `--write-baseline <path>` congela lo existente; sin flags se lee
  // `scripts/check-language-baseline.txt` y se ignoran sus entradas
  // `archivo|palabra` (sin línea: robusto a corrimientos).
  const keyOf = (x: { file: string; word: string }): string => `${x.file}|${x.word}`;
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
}
