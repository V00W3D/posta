import { describe, test, expect } from "bun:test";
import { checkSource } from "./check-jsdoc";

describe("check-jsdoc: exige JSDoc en símbolos exportados (INFRA-18)", () => {
  test("export con JSDoc pasa", () => {
    const src = `/** Suma dos números. */\nexport const add = () => {};`;
    expect(checkSource("f.ts", src)).toEqual([]);
  });
  test("export sin JSDoc falla con archivo, línea y símbolo", () => {
    const src = `export const add = () => {};`;
    const v = checkSource("f.ts", src);
    expect(v).toHaveLength(1);
    expect(v[0]).toMatchObject({ file: "f.ts", line: 1, symbol: "add" });
  });
  test("JSDoc multilínea que cierra dentro de las 3 líneas previas pasa", () => {
    const src = `/**\n * Suma.\n * @returns nada\n */\nexport const add = () => {};`;
    expect(checkSource("f.ts", src)).toEqual([]);
  });
  test("export multilínea: el export arranca en su línea", () => {
    const src = `/** Objeto. */\nexport const config = {\n  a: 1,\n};`;
    expect(checkSource("f.ts", src)).toEqual([]);
  });
  test("export * no exige JSDoc propio", () => {
    expect(checkSource("f.ts", `export * from "./other";`)).toEqual([]);
  });
  test("export {x} re-export no exige JSDoc propio", () => {
    expect(checkSource("f.ts", `export { add } from "./other";`)).toEqual([]);
  });
  test("export type sin JSDoc falla", () => {
    const v = checkSource("f.ts", `export type User = { name: string };`);
    expect(v).toHaveLength(1);
    expect(v[0].symbol).toBe("User");
  });
  test("JSDoc lejos (más de 3 líneas) no vale", () => {
    const src = `/** Viejo. */\n\n\n\nexport const add = () => {};`;
    expect(checkSource("f.ts", src)).toHaveLength(1);
  });
});
