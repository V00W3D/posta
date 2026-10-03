// TYPE: Functional
// ROLE: Tests del checker RC-01/RC-02/RC-03 (INFRA-16).
// RESPONSIBILITY: Exigir reporte con archivo/línea y excepciones válidas.
// MAIN OPERATION: bun test scripts/check-style.test.ts
import { describe, expect, test } from "bun:test";
import { checkSource } from "./check-style";

describe("check-style", () => {
  test("CA-16-01: class reporta archivo y línea", () => {
    const vs = checkSource("f.ts", "const a = 1;\nclass A {}\n");
    expect(vs.length).toBeGreaterThan(0);
    expect(vs[0].file).toBe("f.ts");
    expect(vs[0].line).toBe(2);
    expect(vs[0].rule).toMatch(/RC-01/);
  });
  test("CA-16-01 extra: extends/this/super/modificadores/getter/decorador", () => {
    expect(checkSource("f.ts", "class A extends B {}").length).toBeGreaterThan(0);
    expect(checkSource("f.ts", "const o = () => this.x;").length).toBeGreaterThan(0);
    expect(checkSource("f.ts", "const o = () => super.m();").length).toBeGreaterThan(0);
    expect(checkSource("f.ts", "type T = { x: 1 };\n  private y = 2;").length).toBeGreaterThan(0);
    expect(checkSource("f.ts", "const o = { get x() { return 1; } };").length).toBeGreaterThan(0);
    expect(checkSource("f.ts", "@dec\nconst x = 1;").length).toBeGreaterThan(0);
  });
  test("CA-16-02: function y método abreviado fallan", () => {
    expect(checkSource("f.ts", "function f() {}").some((x) => x.rule.startsWith("RC-02"))).toBe(true);
    expect(checkSource("f.ts", "const f = function () {};").some((x) => x.rule.startsWith("RC-02"))).toBe(true);
    expect(checkSource("f.ts", "const g = function*() {};").some((x) => x.rule.startsWith("RC-02"))).toBe(true);
    expect(checkSource("f.ts", "const o = {\n  m() {}\n};").some((x) => x.rule.startsWith("RC-02"))).toBe(true);
  });
  test("CA-16-03: interface falla, en .d.ts con comentario pasa y sin él falla", () => {
    expect(checkSource("f.ts", "interface X { a: 1 }").some((x) => x.rule.startsWith("RC-03"))).toBe(true);
    const dts = "// framework augmentation: Svelte\ninterface X { a: 1 }";
    expect(checkSource("x.d.ts", dts).filter((x) => x.rule.startsWith("RC-03")).length).toBe(0);
    expect(checkSource("y.d.ts", "interface X { a: 1 }").some((x) => x.rule.startsWith("RC-03"))).toBe(true);
  });
  test("CA-16-04: new permitidos pasan", () => {
    for (const s of ["const a = new Map();", "const d = new Date();", "const u = new URL('https://x');", "const h = new Hono();", "const e = new Set();", "const n = new Intl.NumberFormat('es');"]) {
      expect(checkSource("f.ts", s).filter((x) => x.rule.includes("new")).length).toBe(0);
    }
  });
  test("CA-16-05: svelte y strings/comentarios", () => {
    // comentario/string con 'class' no deben reportarse
    expect(checkSource("f.ts", "// class A {}\nconst s = 'function f() {}';\nconst ok = 1;").length).toBe(0);
    // bloque script simulado: class dentro falla
    const inner = "<script>\nconst a = 1;\nclass A {}\n</script>";
    const m = inner.match(/<script[^>]*>([\s\S]*?)<\/script>/)!;
    expect(checkSource("c.svelte <script>", m[1]).length).toBeGreaterThan(0);
  });
  test("conforme pasa", () => {
    expect(checkSource("f.ts", "export type T = { a: number };\nexport const f = (): number => 1;\n").length).toBe(0);
  });
});
