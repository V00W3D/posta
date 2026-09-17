<script lang="ts">
	/**
	 * @component Textarea
	 * @description Campo de texto multilinea con estilo consistente con Input.svelte.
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
	class="w-full rounded-[var(--radius-sm)] border border-[var(--color-ink-300)] bg-[var(--color-paper-raised)] px-3 py-2 text-[var(--color-ink-900)] placeholder:text-[var(--color-ink-600)] focus:border-[var(--color-brand)] focus:outline-none focus:ring-1 focus:ring-[var(--color-brand)] disabled:opacity-50"
	{placeholder}
	{disabled}
	{rows}
	bind:value
></textarea>
