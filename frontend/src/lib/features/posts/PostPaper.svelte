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
		/** Ignorado (compatibilidad, sin color por propiedad). */
		categoria?: string;
		/** Propiedad visible (mercado|ayuda|aviso|dialogo): tiñe la tarjeta. */
		propiedad?: string;
		/** Contenido de la card (se conserva tal cual). */
		children: Snippet;
	};

	let { id, estilo: _estilo = null, categoria: _categoria = '', propiedad = 'aviso', children }: Props = $props();
</script>

<div class="tarjeta" data-post={id} data-prop={propiedad}>
	{@render children()}
</div>

<style>
	.tarjeta {
		position: relative;
		background: var(--color-paper-raised);
		border: 1px solid var(--color-ink-300);
		box-shadow: var(--shadow-sm);
		transition:
			translate var(--duration-base) var(--ease-out),
			box-shadow var(--duration-base) var(--ease-out);
	}
	.tarjeta[data-prop='mercado'] {
		background: var(--color-papel-mercado);
	}
	.tarjeta[data-prop='ayuda'] {
		background: var(--color-papel-ayuda);
	}
	.tarjeta[data-prop='aviso'] {
		background: var(--color-papel-aviso);
	}
	.tarjeta[data-prop='dialogo'] {
		background: var(--color-papel-dialogo);
	}
	.tarjeta:hover {
		translate: 0 -2px;
		box-shadow: var(--shadow-md);
	}
	@media (prefers-reduced-motion: reduce) {
		.tarjeta,
		.tarjeta[data-prop='mercado'] {
		background: var(--color-papel-mercado);
	}
	.tarjeta[data-prop='ayuda'] {
		background: var(--color-papel-ayuda);
	}
	.tarjeta[data-prop='aviso'] {
		background: var(--color-papel-aviso);
	}
	.tarjeta[data-prop='dialogo'] {
		background: var(--color-papel-dialogo);
	}
	.tarjeta:hover {
			translate: none;
		}
	}
</style>
