// TYPE: Functional
// ROLE: Autotests del verificador de escala DIS-03.
// RESPONSIBILITY: Fijar el comportamiento de cada check con fixtures.
// MAIN OPERATION: bun test ejecuta los tests; exit 1 si alguno falla.

import { describe, expect, test } from "bun:test";
import { checkSpacing, checkRadius, checkMaxWidth } from "./check-layout.ts";

describe("CA-03-01: escala", () => {
	test("p-4 pasa, p-5 falla", () => {
		expect(checkSpacing("a.svelte", '<div class="p-4">').length).toBe(0);
		expect(checkSpacing("a.svelte", '<div class="p-5">').length).toBe(1);
	});
	test("rounded-lg pasa, rounded-2xl falla", () => {
		expect(checkRadius("a.svelte", '<div class="rounded-lg">').length).toBe(0);
		expect(checkRadius("a.svelte", '<div class="rounded-2xl">').length).toBe(1);
	});
	test("max-w literal falla", () => {
		expect(checkMaxWidth("a.svelte", '<div class="max-w-[560px]">').length).toBe(1);
		expect(checkMaxWidth("a.svelte", '<div class="max-w-xl">').length).toBe(0);
	});
});
