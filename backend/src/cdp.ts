// TYPE: Functional
// ROLE: Impresión HTML→PDF con el Chromium sin cabeza (misma técnica que carpeta:pdf).
// RESPONSIBILITY: Navegar una URL, esperar la bandera de lista e imprimir a PDF.
// DEFINED: printPdf.

const SHELL =
	process.env['CHROME_SHELL'] ??
	`${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`;

/** Respuesta mínima del interruptor DevTools (/json). */
type DebugTarget = {
	webSocketDebuggerUrl: string;
};

/**
 * Abre el shell con depuración remota y corre la tarea en la primera pestaña.
 * @param port Puerto de depuración (lo elige el llamador para no chocar).
 * @param run Tarea con envío CDP y evaluación JS.
 */
const withPage = async (
	port: number,
	run: (args: { send: (method: string, params?: Record<string, unknown>) => Promise<never>; waitReady: (flag: string, timeoutMs: number) => Promise<void> }) => Promise<void>
): Promise<void> => {
	const proc = Bun.spawn([SHELL, `--remote-debugging-port=${port}`, '--no-sandbox', '--window-size=1280,900', '--force-device-scale-factor=1', 'about:blank'], {
		stdout: 'ignore',
		stderr: 'ignore'
	});
	try {
		await Bun.sleep(1500);
		const tabs = (await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json())) as DebugTarget[];
		const target = tabs[0];
		if (!target) throw new Error('sin pestaña de depuración');
		const ws = new WebSocket(target.webSocketDebuggerUrl);
		await new Promise<void>((res) => ws.addEventListener('open', () => res(), { once: true }));
		let seq = 0;
		const pending = new Map<number, (v: never) => void>();
		ws.addEventListener('message', (ev) => {
			const m = JSON.parse(String(ev.data)) as { id?: number; result?: never };
			if (m.id !== undefined && pending.has(m.id)) {
				pending.get(m.id)?.(m.result as never);
				pending.delete(m.id);
			}
		});
		const send = (method: string, params: Record<string, unknown> = {}): Promise<never> =>
			new Promise((res) => {
				const id = ++seq;
				pending.set(id, res);
				ws.send(JSON.stringify({ id, method, params }));
			});
		const expr = async (js: string): Promise<unknown> => {
			const r = (await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true })) as {
				result?: { value?: unknown };
			} | null;
			return r?.result?.value ?? null;
		};
		const waitReady = async (flag: string, timeoutMs: number): Promise<void> => {
			const start = Date.now();
			for (;;) {
				if ((await expr(`document.body.dataset.${flag} === 'true'`)) === true) return;
				if (Date.now() - start > timeoutMs) throw new Error(`bandera ${flag} no apareció`);
				await Bun.sleep(500);
			}
		};
		await run({ send, waitReady });
		ws.close();
	} finally {
		proc.kill();
	}
}

/**
 * Imprime una URL a PDF (fondo incluido, tamaño del CSS).
 * @param url Página ya servida con bandera data-pdf-lista.
 * @param port Puerto de depuración libre.
 * @returns Bytes del PDF.
 */
/** Símbolo exportado `printPdf`. */
export const printPdf = async (url: string, basePort = 9450): Promise<Uint8Array> => {
	let bytes: Uint8Array | null = null;
	let port = basePort;
	for (let attempt = 0; attempt < 3; attempt += 1) {
		try {
			await withPage(port, async ({ send, waitReady }) => {
				await send('Page.navigate', { url });
				await waitReady('pdfLista', 25000);
				const out = (await send('Page.printToPDF', { preferCSSPageSize: true, printBackground: true })) as { data?: string } | null;
				if (!out?.data) throw new Error('impresión vacía');
				bytes = Buffer.from(out.data, 'base64');
			});
			break;
		} catch (e) {
			port += 1;
			if (attempt === 2) throw e;
		}
	}
	if (!bytes) throw new Error('impresión vacía');
	return bytes;
}
