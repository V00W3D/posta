// Cliente HTTP mínimo de la CLI: base URL, cookie de sesión y errores legibles.
// Sin dependencias: solo fetch nativo.
import { join } from 'node:path';
import { homedir } from 'node:os';

/** Base del backend (POSTA_BASE la pisa; por defecto el dev local). */
export const base = (): string => process.env.POSTA_BASE ?? 'http://127.0.0.1:8081';

/** Origin que la CLI declara (el backend exige Origin permitido en mutaciones). */
export const origin = (): string => process.env.POSTA_ORIGIN ?? 'http://127.0.0.1:1420';

/** Archivo donde la CLI guarda la cookie de sesión. */
const sessionPath = (): string => process.env.POSTA_SESION ?? join(homedir(), '.config', 'posta', 'sesion');

/** Lee la cookie guardada por `posta login`. */
export const readSession = async (): Promise<string | null> => {
	const f = Bun.file(sessionPath());
	if (!(await f.exists())) return null;
	const sid = (await f.text()).trim();
	return sid ? sid : null;
};

/** Guarda la cookie de sesión en disco (modo 600). */
export const saveSession = async (sid: string): Promise<void> => {
	await Bun.write(sessionPath(), sid, { mode: 0o600 });
};

/** Borra la sesión local. */
export const closeSession = async (): Promise<void> => {
	const { unlink } = await import('node:fs/promises');
	await unlink(sessionPath()).catch(() => {});
};

type Metodo = 'GET' | 'POST' | 'PATCH' | 'DELETE';

/** Llama al backend y devuelve el JSON (o lanza con el mensaje del backend). */
export const call = async <T>(metodo: Metodo, ruta: string, cuerpo?: unknown): Promise<T> => {
	const sid = await readSession();
	const res = await fetch(`${base()}${ruta}`, {
		method: metodo,
		headers: {
			origin: origin(),
			...(cuerpo !== undefined ? { 'content-type': 'application/json' } : {}),
			...(sid ? { cookie: `posta_sid=${sid}` } : {})
		},
		...(cuerpo !== undefined ? { body: JSON.stringify(cuerpo) } : {})
	});
	if (res.status === 401) throw new Error('sin sesión: corré `posta login` primero');
	if (!res.ok) {
		const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
		throw new Error(data?.error?.message ?? `HTTP ${res.status}`);
	}
	if (res.status === 204) return undefined as T;
	return (await res.json()) as T;
};

/** Extrae la cookie posta_sid de un login para guardarla. */
export const sidFrom = (headers: Headers): string => {
	const sid = (headers.get('set-cookie') ?? '').match(/posta_sid=([^;]+)/)?.[1];
	if (!sid) throw new Error('el backend no devolvió sesión');
	return sid;
};
