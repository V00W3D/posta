<script lang="ts">
	/**
	 * @component PostPaper
	 * @description Contenedor formal único de la tarjeta (UI-52): superficie
	 *              clara, borde sutil y sin color por propiedad ni adornos.
	 *              Conserva las props por compatibilidad pero ignora lo decorativo.
	 *
	 * @prop {string} id - Id de la posta (solo ancla, sin seed visual).
	 * @prop {unknown} estilo - Ignorado (compatibilidad con PostNote).
	 */

	import type { Snippet } from 'svelte';

	type Props = {
		/** Id de la posta (ancla, sin efecto visual). */
		id: string;
		/** Estilo (ignorado, compatibilidad). */
		estilo: unknown;
		/** Contenido de la card (se conserva tal cual). */
		children: Snippet;
	};

	let { id, estilo: _estilo = null, children }: Props = $props();
</script>

<div class="tarjeta round-lg" data-post={id}>
	{@render children()}
</div>

<style>
	.tarjeta {
		position: relative;
		background: var(--color-paper-raised);
		border: 1px solid var(--color-line);
		box-shadow: var(--shadow-sm), inset 0 1px 0 var(--color-halo);
		transition:
			translate var(--duration-base) var(--ease-out),
			box-shadow var(--duration-base) var(--ease-out);
	}
	.tarjeta:hover {
		translate: 0 -2px;
		border-color: var(--color-brand-soft);
		box-shadow: var(--shadow-lift);
	}
	@media (prefers-reduced-motion: reduce) {
		.tarjeta,
		.tarjeta:hover {
			translate: none;
		}
	}
</style>
