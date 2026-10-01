<script lang="ts">
	/**
	 * @component AuthHeader
	 * @description Cabecera editorial de las páginas de cuenta: volver + kicker + icono + título + bajada.
	 */

	import type { Snippet } from 'svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';

	interface Props {
		titulo: string;
		bajada?: string;
		kicker?: string;
		margen?: string;
		volverHref?: string;
		volverTexto?: string;
		icono?: Snippet;
	}

	let {
		titulo,
		bajada = '',
		kicker = 'Posta — Tu cuenta',
		margen = 'mb-8',
		volverHref = '',
		volverTexto = '',
		icono
	}: Props = $props();
</script>

{#if volverHref}
	<p class="mb-4">
		<a href={volverHref} class="text-caption underline hover:text-brand"><Icono nombre="ArrowLeft" /> {volverTexto}</a>
	</p>
{/if}
<div class="masthead-rule {margen}">
	<p class="type-kicker mb-1.5">{kicker}</p>
	{#if icono}
		<h1 class="flex items-center gap-3 font-display text-display-lg">
			{@render icono()}{titulo}
		</h1>
	{:else}
		<h1 class="font-display text-display-lg">{titulo}</h1>
	{/if}
	{#if bajada}<p class="mt-1 text-caption text-ink-600">{bajada}</p>{/if}
</div>
