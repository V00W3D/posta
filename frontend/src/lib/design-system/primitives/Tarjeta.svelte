<!--
TYPE: Functional
ROLE: Tarjeta genérica clicable con una sola acción principal
RESPONSIBILITY: Contenedor paper-raised con borde hairline, radio md y padding 16/20
MAIN OPERATION: Renderiza article o botón/enlace según si recibe href u onclick
-->
<script lang="ts">
	/**
	 * @component Tarjeta
	 * @description `paper-raised`, borde hairline, radio `md`, sombra `sm`,
	 *              padding 16 (20 en desktop). Clicable entera solo con una
	 *              sola acción principal (href o onclick, nunca ambos).
	 */
	import type { Snippet } from 'svelte';

	interface Props {
		href?: string;
		onclick?: () => void;
		children: Snippet;
	}

	let { href, onclick, children }: Props = $props();
	const cls =
		'block w-full rounded-md border border-ink-300 bg-paper-raised p-4 shadow-sm sm:p-5';
</script>

{#if href}
	<a {href} class="{cls} transition-shadow hover:shadow-md focus-visible:outline-2">
		{@render children()}
	</a>
{:else if onclick}
	<button type="button" {onclick} class="{cls} cursor-pointer text-left transition-shadow hover:shadow-md">
		{@render children()}
	</button>
{:else}
	<article class={cls}>
		{@render children()}
	</article>
{/if}
