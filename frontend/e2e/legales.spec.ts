// TYPE: Functional
// ROLE: Spec e2e de documentos legales (CA-UI-31-02).
// RESPONSIBILITY: Verificar que /terminos, /privacidad y /normas descargan su PDF.
// MAIN OPERATION: Ninguna (spec).

import { expect, test } from "@playwright/test";
import { openAt } from "./helpers.ts";

test('legales redirigen a PDF', async ({ page, request, baseURL }) => {
	for (const [path, pdf] of [['/terminos', '/terminos.pdf'], ['/privacidad', '/privacidad.pdf'], ['/normas', '/normas.pdf']] as const) {
		const r = await request.get(`${pdf}`);
		expect(r.status(), `${pdf} existe`).toBe(200);
		expect(r.headers()['content-type'] ?? '', `${pdf} es pdf`).toContain('pdf');
		const [descarga] = await Promise.all([
			page.waitForEvent('download', { timeout: 10_000 }).catch(() => null),
			openAt(page, { name: 'desk', width: 1366, height: 768 }, path)
		]);
		expect(descarga?.suggestedFilename() ?? '', `${path} descarga su PDF`).toContain('.pdf');
	}
});
