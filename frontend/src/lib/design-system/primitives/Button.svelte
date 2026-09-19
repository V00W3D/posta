<script lang="ts" module>
	/** Variantes de color del botón. */
	export type ButtonVariant = 'brand' | 'secondary' | 'ghost' | 'danger';
	/** Tamaños del botón. */
	export type ButtonSize = 'sm' | 'md' | 'lg';
</script>

<script lang="ts">
	/**
	 * @component Button
	 * @description Botón con variantes, tamaños y loading. Acepta cualquier
	 *              atributo HTML de button vía `...rest` (type, aria-*, ...).
	 *
	 * @prop {ButtonVariant} [variant='brand'] - Variante de color.
	 * @prop {ButtonSize} [size='md'] - Tamaño.
	 * @prop {boolean} [loading=false] - Spinner + deshabilita.
	 */

	import type { HTMLButtonAttributes } from 'svelte/elements';
	import type { Snippet } from 'svelte';

	interface Props extends HTMLButtonAttributes {
		variant?: ButtonVariant;
		size?: ButtonSize;
		loading?: boolean;
		children: Snippet;
	}

	let {
		variant = 'brand',
		size = 'md',
		loading = false,
		disabled = false,
		type = 'button',
		children,
		...rest
	}: Props = $props();

	const base =
		'inline-flex items-center justify-center gap-2 font-medium transition-colors duration-[var(--transition-fast)] disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap';

	const variants: Record<ButtonVariant, string> = {
		brand: 'bg-brand text-white hover:bg-brand-ink active:bg-brand-ink',
		secondary:
			'bg-transparent border border-ink-300 text-ink-700 hover:border-ink-900 hover:text-ink-900',
		ghost: 'bg-transparent text-ink-600 hover:text-ink-900 hover:bg-ink-200',
		danger: 'bg-transparent border border-danger text-danger hover:bg-danger hover:text-white'
	};

	const sizes: Record<ButtonSize, string> = {
		sm: 'text-[13px] px-3 py-[0.4rem] rounded-[var(--radius-xs)]',
		md: 'text-body px-4 py-2 rounded-[var(--radius-sm)]',
		lg: 'text-body-lg px-6 py-3 rounded-[var(--radius-sm)] tracking-[-0.01em]'
	};
</script>

<button
	{type}
	class="{base} {variants[variant]} {sizes[size]}"
	disabled={disabled || loading}
	{...rest}
>
	{#if loading}
		<span
			class="h-3.5 w-3.5 animate-spin rounded-full border-[1.5px] border-current border-t-transparent"
		></span>
	{/if}
	{@render children()}
</button>
