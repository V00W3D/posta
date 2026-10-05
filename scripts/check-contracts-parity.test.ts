// TYPE: Functional
// ROLE: Test de paridad de contratos duplicados (INFRA-23).
// RESPONSIBILITY: Exigir que los duplicados UX del frontend igualen a la fuente backend.
// MAIN OPERATION: bun test scripts/check-contracts-parity.test.ts
import { describe, expect, test } from "bun:test";

const BACK = "backend/src/contracts";
const FRONT = "frontend/src/lib/contracts";

// Extrae el bloque `export const NOMBRE = ...;` con balanceo de llaves/corchetes.
const blockOf = (src: string, name: string): string => {
	const start = src.indexOf(`export const ${name}`);
	if (start < 0) throw new Error(`falta ${name}`);
	let i = src.indexOf("=", start) + 1;
	let depth = 0;
	let inStr: string | null = null;
	for (; i < src.length; i++) {
		const c = src[i]!;
		if (inStr) {
			if (c === "\\") { i++; continue; }
			if (c === inStr) inStr = null;
			continue;
		}
		if (c === "'" || c === '"' || c === "`") { inStr = c; continue; }
		if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
		if (c === "{" || c === "[") depth++;
		else if (c === "}" || c === "]") depth--;
		else if (c === ";" && depth === 0) return src.slice(start, i + 1).replace(/\s+/g, " ").trim();
	}
	throw new Error(`bloque sin cerrar: ${name}`);
}

const read = async (p: string): Promise<string> => Bun.file(p).text();

describe("contracts-parity", () => {
	test("CA-INFRA-23-01: topes duplicados iguales al backend", async () => {
		const back = await read(`${BACK}/limites.ts`);
		const front = await read(`${FRONT}/limits.ts`);
		for (const name of ["POST_LIMITS", "MESSAGE_LIMITS", "ACCOUNT_LIMITS", "ATTRIBUTE_LIMITS", "GROUP_LIMITS", "SEARCH_LIMITS", "REPORT_LIMITS", "PAGINATION_LIMITS"]) {
			expect(blockOf(front, name)).toBe(blockOf(back, name));
		}
	});
	test("CA-INFRA-23-02: verbos y etiquetas iguales al backend", async () => {
		const back = await read(`${BACK}/verbos.ts`);
		const front = await read(`${FRONT}/verbs.ts`);
		for (const name of ["RESPONSE_TYPES", "VERB_LABELS", "VERBS_BY_CATEGORY", "VERBS_BY_PROPERTY", "PROPIEDADES"]) {
			expect(blockOf(front, name)).toBe(blockOf(back, name));
		}
	});
	test("CA-INFRA-23-03: motivos de reporte y esquemas UX iguales al backend", async () => {
		const backEnums = await read(`${BACK}/enums.ts`);
		const frontEnums = await read(`${FRONT}/enums.ts`);
		expect(blockOf(frontEnums, "REPORT_REASON")).toBe(blockOf(backEnums, "REPORT_REASON"));
		const backEsq = await read(`${BACK}/esquemas.ts`);
		const frontEsq = await read(`${FRONT}/schemas.ts`);
		for (const msg of [
			"el usuario debe medir 3 a 30 caracteres",
			"dirección inválida",
			"la clave pide 8 caracteres con mayúscula, minúscula, dígito y especial",
			"el teléfono pide 7 a 20 caracteres",
			"como mucho 280 caracteres",
			"debe ser una URL http/https",
		]) {
			expect(frontEsq).toContain(msg);
			expect(backEsq).toContain(msg);
		}
		for (const msg of ["por usuario", "arreglo requerido", "clave y valor de texto requeridos"]) {
			expect(frontEsq).toContain(msg);
			expect(backEsq).toContain(msg);
		}
		expect(frontEsq).toContain("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)(?=.*[^A-Za-z0-9]).{8,}$");
	});
});
