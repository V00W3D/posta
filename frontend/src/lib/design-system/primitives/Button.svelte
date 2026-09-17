<script lang="ts">
	/**
	 * @component Button
	 * @description Botón reutilizable con variantes de color, tamaños y estado
	 *              de carga. Radios sobrios y sin sombra propia: el peso visual
	 *              lo da el color/borde, no un box-shadow flotante.
	 *
	 * @prop {string} [variant='brand'] - `'brand'` | `'secondary'` | `'ghost'` | `'danger'`.
	 * @prop {string} [size='md'] - `'sm'` | `'md'` | `'lg'`.
	 * @prop {boolean} [loading=false] - Muestra spinner y deshabilita el botón.
	 * @prop {boolean} [disabled=false] - Deshabilita el botón.
	 * @prop {string} [type='button'] - Tipo HTML del botón.
	 */

	import type { Snippet } from 'svelte';

	interface Props {
		variant?: 'brand' | 'secondary' | 'ghost' | 'danger';
		size?: 'sm' | 'md' | 'lg';
		loading?: boolean;
		disabled?: boolean;
		type?: 'button' | 'submit' | 'reset';
		onclick?: () => void;
		children: Snippet;
	}

	let {
		variant = 'brand',
		size = 'md',
		loading = false,
		disabled = false,
		type = 'button',
		onclick,
		children
	}: Props = $props();

	const base =
		'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-[var(--transition-fast)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap';

	const variants: Record<string, string> = {
		brand: 'bg-ink-900 text-[var(--color-paper)] hover:bg-brand active:bg-brand-ink',
		secondary:
			'bg-transparent border border-ink-300 text-ink-900 hover:border-ink-900',
		ghost: 'bg-transparent text-ink-700 hover:text-ink-900 hover:bg-ink-200',
		danger: 'bg-transparent border border-danger text-danger hover:bg-danger hover:text-[var(--color-paper)]'
	};

	const sizes: Record<string, string> = {
		sm: 'text-[13px] px-3 py-[0.4rem] rounded-[var(--radius-xs)]',
		md: 'text-body px-4 py-2 rounded-[var(--radius-sm)]',
		lg: 'text-body-lg px-6 py-3 rounded-[var(--radius-sm)] tracking-[-0.01em]'
	};
</script>

<button
	{type}
	class="{base} {variants[variant]} {sizes[size]}"
	disabled={disabled || loading}
	onclick={() => onclick?.()}
>
	{#if loading}
		<span
			class="h-3.5 w-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent"
		></span>
	{/if}
	{@render children()}
</button>