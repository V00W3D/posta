<script lang="ts">
	/**
	 * @component Button
	 * @description Botón reutilizable con variantes de color, tamaños y estado
	 *              de carga. Usa los tokens del design system de Posta.
	 *
	 * @prop {string} [variant='brand'] - Variante visual: `'brand'` | `'secondary'` | `'danger'`.
	 * @prop {string} [size='md'] - Tamaño: `'sm'` | `'md'` | `'lg'`.
	 * @prop {boolean} [loading=false] - Muestra spinner y deshabilita el botón.
	 * @prop {boolean} [disabled=false] - Deshabilita el botón.
	 * @prop {string} [type='button'] - Tipo HTML del botón.
	 */

	import type { Snippet } from 'svelte';

	interface Props {
		variant?: 'brand' | 'secondary' | 'danger';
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

	const base = 'inline-flex items-center justify-center gap-2 font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer';

	const variants: Record<string, string> = {
		brand: 'bg-brand text-white hover:bg-brand-ink active:bg-brand-ink',
		secondary: 'bg-paper-raised border border-ink-300 text-ink-900 hover:bg-ink-300/30',
		danger: 'bg-danger text-white hover:opacity-90'
	};

	const sizes: Record<string, string> = {
		sm: 'text-caption px-3 py-1.5 rounded-[var(--radius-sm)]',
		md: 'text-body px-4 py-2 rounded-[var(--radius-md)]',
		lg: 'text-body-lg px-6 py-3 rounded-[var(--radius-md)]'
	};
</script>

<button
	{type}
	class="{base} {variants[variant]} {sizes[size]}"
	disabled={disabled || loading}
	onclick={() => onclick?.()}
>
	{#if loading}
		<span class="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"></span>
	{/if}
	{@render children()}
</button>
