// TYPE: Functional
// ROLE: Hilos de comentarios POST-14 — árbol en memoria desde lista plana.
// RESPONSIBILITY: Armar el árbol padre→hijos con profundidad por mensaje.
// MAIN OPERATION: buildThread convierte mensajes planos en nodos con hijos y depth.

import type { PostMessage } from '$lib/domain/post';

/** Tope visual de sangría (POST-14): más allá sigue anidado sin más margen. */
export const MAX_VISUAL_DEPTH = 6;

/** Nodo del hilo: mensaje más hijos en orden cronológico y profundidad. */
export type ThreadNode = {
	message: PostMessage;
	children: ThreadNode[];
	/** Profundidad lógica (0 = raíz). */
	depth: number;
	/** Cantidad de descendientes (para "N respuestas"). */
	descendants: number;
};

/**
 * Arma el árbol del hilo desde la lista plana cronológica.
 * @param messages Mensajes planos con parent_id opcional.
 * @returns Raíces con hijos anidados en orden cronológico.
 */
export const buildThread = (messages: PostMessage[]): ThreadNode[] => {
	const byId = new Map<string, ThreadNode>();
	for (const m of messages) byId.set(m.id, { message: m, children: [], depth: 0, descendants: 0 });
	const roots: ThreadNode[] = [];
	for (const node of byId.values()) {
		const parentId = node.message.parent_id ?? null;
		const parent = parentId ? byId.get(parentId) : undefined;
		if (parent && parent !== node) {
			node.depth = parent.depth + 1;
			parent.children.push(node);
		} else {
			node.depth = 0;
			roots.push(node);
		}
	}
	const count = (n: ThreadNode): number => {
		let total = 0;
		for (const c of n.children) total += 1 + count(c);
		n.descendants = total;
		return total;
	};
	for (const r of roots) count(r);
	return roots;
};

/**
 * Profundidad visual con tope: la sangría no crece más allá del máximo.
 * @param depth Profundidad lógica.
 * @returns Profundidad visual recortada al tope.
 */
export const visualDepth = (depth: number): number => Math.min(Math.max(0, depth), MAX_VISUAL_DEPTH);
