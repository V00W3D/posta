// TYPE: Functional
// ROLE: Ayudante CDP para los scripts de carpeta (sin dependencias nuevas).
// RESPONSIBILITY: Lanzar headless-shell con depuración remota y exponer
//   send/expr mínimos para navegar, evaluar y cerrar.
// DEFINES: conPagina.

const SHELL = `${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`;

/** Símbolo exportado `conPagina`. */
export const conPagina = async (
	port: number,
	fn: (args: {
		send: (m: string, p?: Record<string, unknown>) => Promise<any>;
		expr: (js: string) => Promise<any>;
	}) => Promise<void>
): Promise<void> => {
	const proc = Bun.spawn([SHELL, `--remote-debugging-port=${port}`, '--no-sandbox', 'about:blank'], {
		stdout: 'ignore',
		stderr: 'ignore'
	});
	try {
		await Bun.sleep(1500);
		const tabs = (await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json())) as {
			webSocketDebuggerUrl: string;
		}[];
		const ws = new WebSocket(tabs[0].webSocketDebuggerUrl);
		await new Promise<void>((res) => ws.addEventListener('open', () => res(), { once: true }));
		let seq = 0;
		const pending = new Map<number, (v: any) => void>();
		ws.addEventListener('message', (ev) => {
			const m = JSON.parse(String(ev.data));
			if (m.id && pending.has(m.id)) {
				pending.get(m.id)!(m.result);
				pending.delete(m.id);
			}
		});
		const send = (m: string, p: Record<string, unknown> = {}): Promise<any> =>
			new Promise((res) => {
				const id = ++seq;
				pending.set(id, res);
				ws.send(JSON.stringify({ id, method: m, params: p }));
			});
		const expr = async (js: string): Promise<any> => {
			const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true });
			return r?.result?.value ?? null;
		};
		await fn({ send, expr });
		ws.close();
	} finally {
		proc.kill();
	}
};
