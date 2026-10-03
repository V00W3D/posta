<!--
TYPE: Functional
ROLE: Tooltip solo desktop con retardo 700ms
RESPONSIBILITY: Ayuda flotante ink-900/micro; nunca única fuente de info
MAIN OPERATION: Envuelve un disparador; muestra texto al hover/foco tras 700ms
-->
<script lang="ts">
	/**
	 * @component Tooltip
	 * @description Solo escritorio (oculto en touch), 700 ms de retraso,
	 *              `ink-900` con texto blanco en `micro`. Nunca es el único
	 *              lugar donde está una información (el disparador ya la da).
	 */
	import type { Snippet } from 'svelte';

	type Props = {
		texto: string;
		children: Snippet;
	};

	let { texto, children }: Props = $props();
	let visible = $state(false);
	let timer: ReturnType<typeof setTimeout> | null = null;

	// Propósito: retardo 700 ms; si el dispositivo es touch no se muestra.
	// Si falla (sin matchMedia), igual funciona con hover/foco.
	const mostrar = () => {
		if (typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches) return;
		timer = setTimeout(() => (visible = true), 700);
	}
	const ocultar = () => {
		if (timer) clearTimeout(timer);
		timer = null;
		visible = false;
	}
</script>

<span
	class="tooltip-caja"
	role="presentation"
	onmouseenter={mostrar}
	onmouseleave={ocultar}
	onfocusin={mostrar}
	onfocusout={ocultar}
>
	{@render children()}
	{#if visible}
		<span role="tooltip" class="tooltip-globo text-micro">{texto}</span>
	{/if}
</span>

<style>
	.tooltip-caja {
		position: relative;
		display: inline-flex;
	}
	.tooltip-globo {
		position: absolute;
		bottom: calc(100% + 6px);
		left: 50%;
		transform: translateX(-50%);
		z-index: var(--z-tooltip);
		max-width: 220px;
		padding: 0.3rem 0.55rem;
		border-radius: var(--radius-sm);
		background: var(--color-ink-900);
		color: var(--color-paper-raised);
		white-space: nowrap;
		pointer-events: none;
	}
	@media (hover: none) {
		.tooltip-globo {
			display: none;
		}
	}
</style>
