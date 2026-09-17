/**
 * @module toast
 * @description Store de notificaciones toast para Posta — reemplaza
 *              window.alert/confirm con feedback no invasivo.
 *
 *              Cada toast tiene un id único, un tipo (info/success/error/warning),
 *              un mensaje y un TTL configurable. Se apilan automáticamente y
 *              se autoeliminan al expirar.
 *
 * @example
 * ```svelte
 * <script>
 *   import { addToast } from '$lib/stores/toast.svelte';
 * </script>
 * <button onclick={() => addToast('success', '¡Cartel publicado!')}>
 *   Publicar
 * </button>
 * ```
 */

export interface Toast {
	id: number;
	type: 'info' | 'success' | 'error' | 'warning';
	message: string;
}

let toasts = $state<Toast[]>([]);
let nextId = 0;

/** Retorna la lista actual de toasts (para renderizar). */
export function getToasts(): Toast[] {
	return toasts;
}

/**
 * Agrega un toast y lo programa para autoeliminarse.
 *
 * @param type - Tipo de notificación.
 * @param message - Mensaje visible para el usuario.
 * @param ttl - Tiempo de vida en ms (default: 4000).
 * @returns El id del toast (útil para dismiss manual).
 */
export function addToast(
	type: Toast['type'],
	message: string,
	ttl: number = 4000
): number {
	const id = nextId++;
	toasts = [...toasts, { id, type, message }];
	setTimeout(() => dismissToast(id), ttl);
	return id;
}

/** Elimina un toast por id. */
export function dismissToast(id: number): void {
	toasts = toasts.filter((t) => t.id !== id);
}
