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
		text: string;
		children: Snippet;
	};

	let { text, children }: Props = $props();
	let visible = $state(false);
	let timer: ReturnType<typeof setTimeout> | null = null;
	const globoId = `tooltip-${Math.random().toString(36).slice(2, 8)}`;

	// Propósito: retardo 700 ms; si el dispositivo es touch no se muestra.
	// Si falla (sin matchMedia), igual funciona con hover/foco.
	const mostrar = () => {
		if (typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches) return;
		timer = setTimeout(() => (visible = true), 700);
	}
	const mostrarYa = () => {
		if (typeof window !== 'undefined' && window.matchMedia?.('(hover: none)').matches) return;
		if (timer) clearTimeout(timer);
		timer = null;
		visible = true;
	};
	const ocultar = () => {
		if (timer) clearTimeout(timer);
		timer = null;
		visible = false;
	};
	const alTecla = (e: KeyboardEvent) => {
		if (e.key === 'Escape') ocultar();
	};
</script>

<span
	class="tooltip-caja"
	role="presentation"
	aria-describedby={visible ? globoId : undefined}
	onmouseenter={mostrar}
	onmouseleave={ocultar}
	onfocusin={mostrarYa}
	onfocusout={ocultar}
	onkeydown={alTecla}
>
	{@render children()}
	{#if visible}
		<span role="tooltip" id={globoId} class="tooltip-globo text-micro">{text}</span>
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
