// CA-DOC-03-01: toda ruta registrada en la app figura en GET /openapi.json.
// TYPE: Functional — contraste de cobertura del contrato contra app.routes.
// Sin DB: no toca datos, solo el documento y el registro de rutas.
import { describe, test, expect } from 'bun:test';
import { createApp } from '../src/config/http.ts';

describe('doc03-openapi (sin db)', () => {
	test('CA-DOC-03-01 · toda ruta registrada figura en el contrato', async () => {
		const app = createApp();
		const reales = new Set<string>();
		for (const r of app.routes) {
			const metodo = (r as { method: string }).method.toLowerCase();
			const path = (r as { path: string }).path;
			if (metodo === 'options' || (r as { method: string }).method === 'ALL') continue;
			reales.add(`${metodo} ${path}`);
		}
		const res = await app.request('/openapi.json');
		expect(res.status).toBe(200);
		const doc = (await res.json()) as {
			openapi: string;
			paths: Record<string, Record<string, unknown>>;
		};
		expect(doc.openapi).toMatch(/^3\./);
		const cubiertas = new Set<string>();
		for (const [path, metodos] of Object.entries(doc.paths))
			for (const m of Object.keys(metodos)) {
				const normalizado = path.replace(/\{[^}]+\}/g, ':param');
				cubiertas.add(`${m} ${normalizado}`);
			}
		const normalizarReal = (clave: string) => clave.replace(/:[A-Za-z_]+/g, ':param');
		const faltantes = [...reales]
			.map((k) => ({ original: k, normal: normalizarReal(k).replace(/^([A-Z]+)/, (m) => m.toLowerCase()) }))
			.filter((k) => !cubiertas.has(k.normal))
			.map((k) => k.original);
		expect(faltantes).toEqual([]);
		// Sin extras: nada en el contrato que la app no registre.
		const realesNormal = new Set(
			[...reales].map((k) => normalizarReal(k).replace(/^([A-Z]+)/, (m) => m.toLowerCase()))
		);
		const extras = [...cubiertas].filter((k) => !realesNormal.has(k));
		expect(extras).toEqual([]);
	});
});
