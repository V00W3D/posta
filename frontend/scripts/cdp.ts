// TYPE: Functional
// ROLE: Único punto de contacto con Chrome DevTools Protocol.
// RESPONSIBILITY: Abrir un headless shell, exponer send()/expr() y cerrarlo.
// DEFINES: SHELL, Pagina, conPagina, puertoLibre.

import { createServer } from 'node:net';

/** Binario del headless shell que instala Playwright (sin Brave, que no imprime). */
export const SHELL =
	process.env.CARPETA_CHROMIUM ??
	`${process.env.HOME}/.cache/ms-playwright/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`;

/** Espera a que el shell abra su puerto de depuración (hasta 15 s). */
const esperarPuerto = async (port: number): Promise<void> => {
	for (let i = 0; i < 30; i++) {
		try {
			await fetch(`http://127.0.0.1:${port}/json/version`);
			return;
		} catch {
			await Bun.sleep(500);
		}
	}
	throw new Error(`el navegador no abrió el puerto ${port} en 15 s`);
};

/** Un puerto TCP libre en loopback: evita hablar con un navegador viejo del mismo puerto. */
export const puertoLibre = (): Promise<number> =>
	new Promise((res, rej) => {
		const s = createServer();
		s.once('error', rej);
		s.listen(0, '127.0.0.1', () => {
			const p = (s.address() as { port: number }).port;
			s.close(() => res(p));
		});
	});

/**
 * Impresión a PDF con el error de CDP a la vista, en lugar de un `undefined` silencioso.
 * @param send - Canal CDP de la página.
 * @returns PDF en base64.
 */
export const imprimirPdf = async (
	send: (metodo: string, params?: Record<string, unknown>) => Promise<any>
): Promise<string> => {
	const r = await send('Page.printToPDF', {
		preferCSSPageSize: true,
		printBackground: true,
		generateDocumentOutline: true
	});
	const dato = r?.data;
	if (typeof dato !== 'string' || dato.length === 0) throw new Error('Page.printToPDF no devolvió datos');
	return dato;
};

/** Canal abierto contra una pestaña: envío crudo y evaluación de expresiones. */
export type Pagina = {
	send: (metodo: string, params?: Record<string, unknown>) => Promise<any>;
	expr: (js: string) => Promise<any>;
};

/**
 * Abre un headless shell, entrega la página a `fn` y lo cierra pase lo que pase.
 * @param fn - Trabajo a ejecutar con `send` y `expr`.
 */
export const conPagina = async (fn: (pagina: Pagina) => Promise<void>): Promise<void> => {
	const port = await puertoLibre();
	const proc = Bun.spawn(
		[
			SHELL,
			...(process.env.CARPETA_CHROMIUM ? ['--headless=new'] : []),
			`--remote-debugging-port=${port}`,
			'--no-sandbox',
			'--window-size=1600,900',
			'--force-device-scale-factor=1',
			'about:blank'
		],
		{ stdout: 'ignore', stderr: 'ignore' }
	);
	try {
		// El shell tarda entre 1 y 4 s en levantar el puerto según la carga del
		// equipo: con 1,5 s fijos, en una máquina ocupada el fetch de /json cae
		// en ECONNREFUSED y las capturas abortan. Se reintenta hasta 15 s.
		await esperarPuerto(port);
		const tabs = (await fetch(`http://127.0.0.1:${port}/json`).then((r) => r.json())) as {
			webSocketDebuggerUrl: string;
		}[];
		const ws = new WebSocket(tabs[0]!.webSocketDebuggerUrl);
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
		const send = (metodo: string, params: Record<string, unknown> = {}): Promise<any> =>
			new Promise((res) => {
				const id = ++seq;
				pending.set(id, res);
				ws.send(JSON.stringify({ id, method: metodo, params }));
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
