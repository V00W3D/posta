<script lang="ts">
	/**
	 * @component PostPaper
	 * @description Contenedor formal único de la tarjeta (UI-52): superficie
	 *              clara, borde sutil y sin color por propiedad, cinta, pin,
	 *              textura ni adornos. Conserva las props por compatibilidad
	 *              pero ignora lo decorativo.
	 *
	 * @prop {string} id - Id de la posta (solo ancla, sin seed visual).
	 * @prop {unknown} estilo - Ignorado (compatibilidad con PostNote).
	 * @prop {string} [pin] - Ignorado (compatibilidad).
	 */

	import type { Snippet } from 'svelte';

	type Props = {
		/** Id de la posta (ancla, sin efecto visual). */
		id: string;
		/** Estilo (ignorado, compatibilidad). */
		estilo: unknown;
		/** Ignorado (compatibilidad). */
		pin?: string | null;
		/** Ignorado (compatibilidad, sin color por propiedad). */
		categoria?: string;
		/** Contenido de la card (se conserva tal cual). */
		children: Snippet;
	};

	let { id, estilo: _estilo = null, pin: _pin = null, categoria: _categoria = '', children }: Props = $props();
</script>

<div class="tarjeta" data-post={id}>
	{@render children()}
</div>

<style>
	.tarjeta {
		position: relative;
		background: var(--color-paper-raised);
		border: 1px solid var(--color-ink-300);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-sm);
		transition:
			translate var(--duration-base) var(--ease-out),
			box-shadow var(--duration-base) var(--ease-out);
	}
	.tarjeta:hover {
		translate: 0 -2px;
		box-shadow: var(--shadow-md);
	}
	@media (prefers-reduced-motion: reduce) {
		.tarjeta,
		.tarjeta:hover {
			translate: none;
		}
	}
</style>
