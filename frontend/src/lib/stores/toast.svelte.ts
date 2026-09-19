/**
 * @module toast
 * @description Store de notificaciones toast — reemplaza window.alert/confirm
 *              con feedback no invasivo. Cada toast tiene id, tipo, mensaje y
 *              TTL; se apilan y se autoeliminan. Se expone como objeto.
 *
 * @example
 * ```svelte
 * <script>
 *   import { toast } from '$lib/stores/toast.svelte';
 * </script>
 * <button onclick={() => toast.show('success', '¡Cartel publicado!')}>
 *   Publicar
 * </button>
 * ```
 */

export interface Toast {
	id: number;
	type: 'info' | 'success' | 'error' | 'warning';
	message: string;
}

let list = $state<Toast[]>([]);
let nextId = 0;

/** Cola de toasts: lista, show y dismiss. */
export const toast = {
	/** Toasts activos (para renderizar). */
	get list(): Toast[] {
		return list;
	},

	/**
	 * Agrega un toast con autoeliminación.
	 *
	 * @param type - Tipo de notificación.
	 * @param message - Mensaje visible.
	 * @param ttl - Tiempo de vida en ms (default: 4000).
	 * @returns El id (útil para dismiss manual).
	 */
	show(type: Toast['type'], message: string, ttl: number = 4000): number {
		const id = nextId++;
		list = [...list, { id, type, message }];
		setTimeout(() => toast.dismiss(id), ttl);
		return id;
	},

	/** Elimina un toast por id. */
	dismiss(id: number): void {
		list = list.filter((t) => t.id !== id);
	}
};
