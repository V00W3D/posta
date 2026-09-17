<script lang="ts">
	/**
	 * @component Textarea
	 * @description Campo de texto multilinea con estilo consistente con Input.svelte
	 *              (borde recto, foco por color de borde, sin ring difuso).
	 *
	 * @prop {string} value - Valor bindeable.
	 * @prop {string} [placeholder] - Texto placeholder.
	 * @prop {boolean} [disabled] - Deshabilitado.
	 * @prop {number} [rows] - Filas visibles (default 4).
	 */
	import type { Snippet } from 'svelte';

	let {
		value = $bindable(''),
		placeholder = '',
		disabled = false,
		rows = 4,
		children
	}: {
		value?: string;
		placeholder?: string;
		disabled?: boolean;
		rows?: number;
		children?: Snippet;
	} = $props();
</script>

<textarea
	class="w-full resize-y rounded-xs border border-ink-300 bg-paper-raised px-3 py-2 text-body text-ink-900 placeholder:text-ink-600/60 transition-colors duration-(--transition-fast) focus:border-ink-900 focus:outline-none disabled:opacity-50"
	{placeholder}
	{disabled}
	{rows}
	bind:value
></textarea>