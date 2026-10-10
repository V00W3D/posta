// TYPE: Functional
// ROLE: Verificación RC-01/RC-02/RC-03 del estilo funcional (INFRA-16).
// RESPONSIBILITY: Reportar construcciones prohibidas con archivo, línea y regla.
// MAIN OPERATION: checkTree recorre el alcance y devuelve violaciones; exit 1 si hay.

export type Violation = { file: string; line: number; rule: string; text: string };

const ALLOW_NEW = new Set([
  "Map", "Set", "WeakMap", "WeakSet", "Date", "URL", "URLSearchParams",
  "Error", "TypeError", "RangeError", "SyntaxError", "Promise", "RegExp",
  "FormData", "AbortController", "AbortSignal", "Headers", "Request", "Response", "Hono",
  "HTTPException", "CustomEvent", "KeyboardEvent", "IntersectionObserver", "ResizeObserver", "BroadcastChannel",
  "WebSocket", "Image", "Uint8Array", "Previewer", "AsyncLocalStorage", "TextEncoder",
]);

// Reemplaza comentarios y strings por espacios (preserva \n) para regex deterministas.
export const strip = (src: string): string => {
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

const hasAugmentation = (raw: string): boolean =>
  /framework augmentation:\s*\S+/.test(raw);

// Intención: una sola pasada de regex por línea sobre código ya opacado;
// qué falla si: falsos positivos por regex → se ajustan patrones, no el alcance.
// Efecto: lista de violaciones con archivo/línea/regla.
export const checkSource = (file: string, raw: string): Violation[] => {
  const v: Violation[] = [];
  const src = strip(raw);
  const lines = src.split("\n");
  const isDts = file.endsWith(".d.ts");
  const exemptInterface = isDts && hasAugmentation(raw);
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
      if (!ALLOW_NEW.has(base)) push("RC-01:new:" + base);
    }
  });
  return v;
};

const SCOPES = ["backend", "frontend/src", "scripts"];
const EXCLUDE = [/node_modules/, /\/build\//, /\.svelte-kit\//, /drizzle\//, /\.test\./, /check-style/];

const walk = async (dir: string, acc: string[]): Promise<void> => {
  const { readdir } = await import("node:fs/promises");
  let entries: any[] = [];
  try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = dir + "/" + e.name;
    if (EXCLUDE.some((rx) => rx.test(p))) continue;
    if (e.isDirectory()) await walk(p, acc);
    else if (/\.tsx?$/.test(p) || /\.svelte$/.test(p)) acc.push(p);
  }
};

const extractScripts = (file: string, raw: string): Array<[string, string]> => {
  if (!file.endsWith(".svelte")) return [[file, raw]];
  const parts: Array<[string, string]> = [];
  const rx = /<script[^>]*>([\s\S]*?)<\/script>/g;
  let m;
  while ((m = rx.exec(raw))) parts.push([file + " <script>", m[1]]);
  return parts;
};

export const checkTree = async (root: string): Promise<Violation[]> => {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const files: string[] = [];
  for (const s of SCOPES) await walk(join(root, s), files);
  // configs propias .ts de raíz
  for (const f of ["svelte.config.ts", "vite.config.ts", "drizzle.config.ts", "svelte.config.js", "vite.config.js"]) {
    try { await readFile(join(root, f), "utf8"); files.push(join(root, f)); } catch { /* ausente */ }
  }
  const out: Violation[] = [];
  for (const f of files) {
    if (EXCLUDE.some((rx) => rx.test(f))) continue;
    const raw = await readFile(f, "utf8");
    for (const [name, code] of extractScripts(f, raw)) out.push(...checkSource(name, code));
  }
  return out;
};

if (import.meta.main) {
  const root = process.cwd();
  const vs = await checkTree(root);
  for (const x of vs) console.log(`${x.file}:${x.line}: ${x.rule}: ${x.text}`);
  if (vs.length > 0) { console.error(`check-style: ${vs.length} violación(es)`); process.exit(1); }
  console.log("check-style: OK");
}
