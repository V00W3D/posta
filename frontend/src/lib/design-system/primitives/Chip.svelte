<!--
TYPE: Functional
ROLE: Chip de filtro interactivo (vs insignia no interactiva)
RESPONSIBILITY: Filtro toggle 32px con estado seleccionado accesible
MAIN OPERATION: Botón con aria-pressed; seleccionado = brand-soft + borde brand + tilde
-->
<script lang="ts">
	/**
	 * @component Chip
	 * @description Filtro interactivo de 32 px: borde hairline; seleccionado =
	 *              `brand-soft` + borde `brand` + tilde. La insignia (Badge)
	 *              es no interactiva; el chip siempre es un filtro.
	 */
	import type { Snippet } from 'svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';

	type Props = {
		seleccionado?: boolean;
		disabled?: boolean;
		onclick?: () => void;
		children: Snippet;
	};

	let { seleccionado = false, disabled = false, onclick, children }: Props = $props();
</script>

<button
	type="button"
	class="inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-full px-3 text-body whitespace-nowrap transition-colors {seleccionado
		? 'bg-brand-soft font-semibold text-ink-900'
		: 'bg-transparent text-ink-700 hover:text-ink-900'} {disabled
		? 'cursor-not-allowed opacity-50'
		: ''}"
	style="border: 1px solid {seleccionado
		? 'var(--color-brand)'
		: 'var(--color-ink-300)'};"
	aria-pressed={seleccionado}
	{disabled}
	{onclick}
>
	{#if seleccionado}<Icon name="Check" />{/if}
	{@render children()}
</button>
