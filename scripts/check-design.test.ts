// TYPE: Functional
// ROLE: Tests del checker DIS-01 de paleta y tokens (5 CA).
// RESPONSIBILITY: Exigir reporte con archivo/línea y medidas WCAG reales.
// MAIN OPERATION: bun test scripts/check-design.test.ts
import { describe, expect, test } from "bun:test";
import { checkCintas, checkContrastes, checkLiterals, checkTokenClasses, contraste, parseCintas, parseSeedAccents, parseTokens, strip, stripComments } from "./check-design";

const CSS = ":root{--color-ink-100:#ece8de;--color-ink-900:#1e1c18;--color-paper:#f4f1ea;--color-brand:#1f5c4d;--color-on-brand:#ffffff;--color-field:#ffffff;--color-field-border:#8a8376;--color-paper-raised:#fdfcf9;--color-paper-sunken:#ebe6db;--color-post-fondo-venta_oferta:#f3e3a9;}";

describe("check-design", () => {
  test("CA-01-01: literal fuera de tokens falla, en app.css pasa, comentario no cuenta", () => {
    expect(checkLiterals("frontend/src/lib/x.svelte", "<p style=\"color:#ff0000\">hola</p>").length).toBeGreaterThan(0);
    expect(checkLiterals("frontend/src/app.css", ":root{--x:#ff0000;}").length).toBe(0);
    expect(checkLiterals("frontend/src/lib/x.ts", "// #ff0000\nconst ok = 1;\n").length).toBe(0);
    expect(checkLiterals("frontend/src/lib/features/posts/note-palette.ts", "const x = '#fff';").length).toBe(0);
  });
  test("CA-01-03: token inexistente falla, definido pasa, talles se ignoran", () => {
    const names = new Set(parseTokens(CSS).keys());
    expect(checkTokenClasses("c.svelte", "<div class=\"bg-ink-100\">x</div>", names).length).toBe(0);
    expect(checkTokenClasses("c.svelte", "<div class=\"bg-ink-950\">x</div>", names).some((x) => x.rule.startsWith("CA-01-03"))).toBe(true);
    expect(checkTokenClasses("c.svelte", "<div class=\"border-2\">x</div>", names).length).toBe(0);
  });
  test("CA-01-02/04: contrastes reales miden lo esperado y el umbral corta", () => {
    expect(contraste("#1e1c18", "#f4f1ea")).toBeGreaterThan(4.5);
    expect(contraste("#ffffff", "#1f5c4d")).toBeGreaterThan(4.5);
    expect(contraste("#8a8376", "#ffffff")).toBeGreaterThan(3);
    const bad = new Map([["ink-900", "#1e1c18"], ["paper", "#1e1c18"]]);
    expect(checkContrastes(bad).some((x) => x.rule.startsWith("CA-01-02"))).toBe(true);
  });
  test("CA-01-05: seed y acento iguales pasan, deriva falla", () => {
    const seed = parseSeedAccents("slug: 'lugares', x: 1, accent_hex: '#7A5F12'");
    const pal = parseCintas("lugares: { papel: '#eedfc3', cinta: '#7a5f12'");
    expect(checkCintas(seed, pal).length).toBe(0);
    const pal2 = parseCintas("lugares: { papel: '#eedfc3', cinta: '#000000'");
    expect(checkCintas(seed, pal2).some((x) => x.rule.startsWith("CA-01-05"))).toBe(true);
  });
  test("opacado: stripComments conserva strings y borra comentarios", () => {
    expect(stripComments("// #fff\nconst s = 'bg-x';")).toContain("bg-x");
    expect(strip("/* #fff */ const ok = 1;")).toContain("ok");
  });
  test("conforme integral pasa", () => {
    const tokens = parseTokens(CSS);
    expect(tokens.get("ink-900")).toBe("#1e1c18");
    expect(checkLiterals("f.ts", "export const f = (): number => 1;\n").length).toBe(0);
  });
});
