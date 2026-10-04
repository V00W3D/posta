// TYPE: Functional
// ROLE: Verificación RC-05 JSDoc en símbolos exportados (INFRA-18).
// RESPONSIBILITY: Reportar exports sin JSDoc con archivo, línea y símbolo.
// MAIN OPERATION: checkTree recorre el alcance y devuelve violaciones; exit 1 si hay.

export type Violation = { file: string; line: number; symbol: string };

export const checkSource = (file: string, raw: string): Violation[] => {
  const v: Violation[] = [];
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

const SCOPES = ["backend/src", "shared/src", "frontend/src/lib", "promo/src"];
const EXCLUDE = [/node_modules/, /\/build\//, /\.svelte-kit\//];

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
  // Sin <script>: igual revisar (puede tener export en module context raro) → no.
  let found = false;
  while ((m = rx.exec(raw))) { found = true; parts.push([file + " <script>", m[1]]); }
  if (!found) return [];
  return parts;
};

export const checkTree = async (root: string): Promise<Violation[]> => {
  const { readFile } = await import("node:fs/promises");
  const { join } = await import("node:path");
  const files: string[] = [];
  for (const s of SCOPES) await walk(join(root, s), files);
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
  for (const x of vs) console.log(`${x.file}:${x.line}: ${x.symbol} sin JSDoc`);
  if (vs.length > 0) { console.error(`check-jsdoc: ${vs.length} símbolo(s) sin JSDoc`); process.exit(1); }
  console.log("check-jsdoc: OK");
}
