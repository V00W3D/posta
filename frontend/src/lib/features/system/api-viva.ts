// Habla con el sistema vivo: openapi + fuente dev. Sin auth, solo local.
import { BASE_URL } from '$lib/core/http';

/** Un endpoint vivo: método, path, summary y sus códigos. */
export type LiveEndpoint = { method: string; path: string; summary: string; codes: number[] };

/** Una entrada del árbol con sus líneas y sus paths de contrato. */
export type LiveEntry = { path: string; lines: number; kind: string; routes?: string[] };

/** Trae el mapa de la API desde el openapi que sirve el propio backend. */
export const fetchMap = async (): Promise<{ tags: string[]; byTag: Record<string, LiveEndpoint[]> }> => {
	const r = await fetch(`${BASE_URL}/openapi.json`);
	if (!r.ok) throw new Error(`mapa ${r.status}`);
	const d = (await r.json()) as {
		paths: Record<string, Record<string, { summary?: string; tags?: string[]; responses?: Record<string, unknown> }>>;
	};
	const byTag: Record<string, LiveEndpoint[]> = {};
	for (const [path, methods] of Object.entries(d.paths)) {
		for (const [method, op] of Object.entries(methods)) {
			const tag = op.tags?.[0] ?? 'otros';
			(byTag[tag] ??= []).push({
				method: method.toUpperCase(),
				path,
				summary: op.summary ?? '',
				codes: Object.keys(op.responses ?? {}).map(Number)
			});
		}
	}
	for (const list of Object.values(byTag)) list.sort((a, b) => (a.path < b.path ? -1 : 1));
	return { tags: Object.keys(byTag).sort(), byTag };
};

/** Trae el árbol del código (solo dev local; falla fuera). */
export const fetchTree = async (): Promise<LiveEntry[]> => {
	const r = await fetch(`${BASE_URL}/system/tree`);
	if (!r.ok) throw new Error(`arbol ${r.status}`);
	return ((await r.json()) as { files: LiveEntry[] }).files;
};

/** Trae el content de un archivo (solo dev local). */
export const fetchSource = async (path: string): Promise<{ lines: number; content: string }> => {
	const r = await fetch(`${BASE_URL}/system/source?path=${encodeURIComponent(path)}`);
	if (!r.ok) throw new Error(`fuente ${r.status}`);
	return (await r.json()) as { lines: number; content: string };
};
