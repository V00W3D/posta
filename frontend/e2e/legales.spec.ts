// TYPE: Functional
// ROLE: Spec e2e de documentos legales (CA-UI-31-02).
// RESPONSIBILITY: Verificar que /terminos, /privacidad y /normas descargan su PDF.
// MAIN OPERATION: Ninguna (spec).

import { expect, test } from "@playwright/test";
import { openAt } from "./helpers.ts";

test('legales redirigen a PDF', async ({ browser, request, baseURL }) => {
	// Las 3 legales en paralelo (contextos independientes, sin estado compartido).
	await Promise.all((([['/terminos', '/terminos.pdf'], ['/privacidad', '/privacidad.pdf'], ['/normas', '/normas.pdf']] as const)).map(async ([path, pdf]) => {
		const r = await request.get(`${pdf}`);
		expect(r.status(), `${pdf} existe`).toBe(200);
		expect(r.headers()['content-type'] ?? '', `${pdf} es pdf`).toContain('pdf');
		const ctx = await browser.newContext({ viewport: { width: 1366, height: 768 } });
		try {
			const p = await ctx.newPage();
			const [descarga] = await Promise.all([
				p.waitForEvent('download', { timeout: 10_000 }).catch(() => null),
				openAt(p, { name: 'desk', width: 1366, height: 768 }, path)
			]);
			expect(descarga?.suggestedFilename() ?? '', `${path} descarga su PDF`).toContain('.pdf');
		} finally {
			await ctx.close();
		}
	}));
});
