// TYPE: Functional
// ROLE: Pruebas del verificador RC-04 (INFRA-17, CA-01 a CA-05).
// RESPONSIBILITY: Fijar cada criterio de aceptación con fixtures mínimas.
// MAIN OPERATION: cada test corre checkSource/checkFileName/loadDictionary sobre un fixture.

import { describe, expect, test } from "bun:test";
import {
  checkFileName,
  checkSource,
  loadDictionary,
  type Dict,
} from "./check-language";

const TASKS = `
<!-- CARD-START id=97 -->
| Español (no usar en el código) | Inglés |
| ------------------------------ | ------ |
| \`buscarPostas\` | \`searchPosts\` |
| \`mensajes\` | \`messages\` |
| \`buscar\` | \`search\` |
| \`postas\` | \`posts\` |
<!-- CARD-END id=97 -->
`;

const dict: Dict = loadDictionary(TASKS);

describe("check-language", () => {
  test("CA-17-01: buscarPostas falla y sugiere searchPosts", () => {
    const vs = checkSource("a.ts", "const buscarPostas = () => {};", dict);
    expect(vs.length).toBeGreaterThan(0);
    expect(vs.some((x) => x.suggestion.includes("searchPosts"))).toBe(true);
  });
  test("CA-17-02: archivo mensajes.ts falla y sugiere messages.ts", () => {
    const vs = checkFileName("src/mensajes.ts", dict);
    expect(vs.length).toBe(1);
    expect(vs[0].suggestion).toBe("messages.ts");
  });
  test("CA-17-03: texto, comentario y título de test en español pasan", () => {
    const src = [
      "// este comentario habla de buscar postas",
      'const ok = "los mensajes pendientes";',
      'it("muestra los mensajes en español", () => {});',
      "const searchPosts = () => {};",
    ].join("\n");
    expect(checkSource("a.test.ts", src, dict)).toEqual([]);
  });
  test("CA-17-04: tilde o ñ en identificador falla", () => {
    expect(checkSource("a.ts", "const campaña = 1;", dict).length).toBeGreaterThan(0);
    expect(checkSource("a.ts", "const diseno = 1;", dict).length).toBe(0);
  });
  test("CA-17-05: una fila nueva del 97 se rechaza", () => {
    const d2 = loadDictionary(
      TASKS.replace("<!-- CARD-END id=97 -->",
        "| `chirimbolo` | `whatchamacallit` |\n<!-- CARD-END id=97 -->"),
    );
    const vs = checkSource("a.ts", "const chirimbolo = 1;", d2);
    expect(vs.length).toBe(1);
    expect(vs[0].suggestion).toContain("whatchamacallit");
    // Con el diccionario viejo, pasa.
    expect(checkSource("a.ts", "const chirimbolo = 1;", dict)).toEqual([]);
  });
  test("tasks.md ilegible falla con mensaje claro", () => {
    expect(() => loadDictionary("sin bloque")).toThrow(/tasks\.md/);
  });
  test("posta_sid y contrato wire no se reportan", () => {
    const src = "const posta_sid = c.req.header('cookie');\nobj.categoria;";
    expect(checkSource("a.test.ts", src, dict)).toEqual([]);
  });
  test("CA-17-06: ratchet — la baseline perdona lo existente, no lo nuevo", () => {
    // Clave `archivo|palabra` (sin línea): robusta a corrimientos.
    const keyOf = (x: { file: string; word: string }): string => `${x.file}|${x.word}`;
    const todasViejas = checkSource("viejo.ts", "const buscarPostas = () => {};", dict);
    expect(todasViejas.length).toBeGreaterThan(0);
    const base = new Set(todasViejas.map(keyOf));
    const viejas = todasViejas.filter((x) => !base.has(keyOf(x)));
    expect(viejas).toEqual([]);
    const nuevas = checkSource("nuevo.ts", "const buscarPostas = () => {};", dict)
      .filter((x) => !base.has(keyOf(x)));
    expect(nuevas.length).toBeGreaterThan(0);
  });
});
