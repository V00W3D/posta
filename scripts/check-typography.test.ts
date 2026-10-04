// TYPE: Functional
// ROLE: Autotests del verificador de tipografía DIS-02.
// RESPONSIBILITY: Fijar el comportamiento de cada check con fixtures.
// MAIN OPERATION: bun test ejecuta los 4 tests; exit 1 si alguno falla.

import { describe, expect, test } from "bun:test";
import { checkFontFiles, checkFontLoading, checkFontFamily, checkFontSizes } from "./check-typography.ts";

describe("CA-02-01: archivos y carga", () => {
	test("faltan y pesan de más fallan", () => {
		const sizes = new Map([["barlow-400-latin.woff2", 22196], ["barlow-500-latin.woff2", 99999]]);
		const vs = checkFontFiles(sizes);
		expect(vs.some((x) => x.rule.includes("falta"))).toBe(true);
		expect(vs.some((x) => x.rule.includes("peso"))).toBe(true);
	});
	test("preload y swap exigidos", () => {
		const vs = checkFontLoading("<html></html>", ":root{}");
		expect(vs.length).toBe(3);
		const ok = checkFontLoading(
			'<link rel="preload" href="/fonts/barlow-400-latin.woff2"/><link rel="preload" href="/fonts/barlowcondensed-700-latin.woff2"/>',
			"@font-face{font-display: swap}"
		);
		expect(ok.length).toBe(0);
	});
});

describe("CA-02-02: sin familias literales", () => {
	test("var(--font-*) pasa, literal falla", () => {
		expect(checkFontFamily("a.svelte", ".x{font-family: var(--font-body)}").length).toBe(0);
		expect(checkFontFamily("a.svelte", ".x{font-family: Arial}").length).toBe(1);
	});
});

describe("CA-02-04: escala", () => {
	test("11px y 1.2rem fallan, 12px y micro pasan", () => {
		expect(checkFontSizes("a.svelte", '<p class="text-[11px]">').length).toBe(1);
		expect(checkFontSizes("a.svelte", '<p class="text-[12px]">').length).toBe(0);
		expect(checkFontSizes("a.svelte", ".x{font-size: 1.2rem}").length).toBe(1);
		expect(checkFontSizes("a.svelte", ".x{font-size: 16px}").length).toBe(0);
	});
});
