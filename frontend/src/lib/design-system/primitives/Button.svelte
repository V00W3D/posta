<script lang="ts" module>
	/** Variantes de color del botón. Principal = amarillo `senal` (uno por pantalla). */
	export type ButtonVariant = 'principal' | 'brand' | 'secondary' | 'texto' | 'ghost' | 'danger';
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

	type Props = HTMLButtonAttributes & {
		variant?: ButtonVariant;
		size?: ButtonSize;
		loading?: boolean;
		children: Snippet;
	};

	let {
		variant = 'brand',
		size = 'md',
		loading = false,
		disabled = false,
		type = 'button',
		children,
		class: extra = '',
		...rest
	}: Props = $props();

	// Propósito: alturas 32/40/48, radio md, padding lateral 16; cargando con
	// ancho fijo y aria-busy; active con translateY(1px). Si falla, es un botón.
	const base =
		'relative inline-flex items-center justify-center gap-2 rounded-md font-medium transition-all duration-(--duration-fast) disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-ink disabled:shadow-none disabled:border-transparent active:translate-y-[1px] cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand [&_svg]:size-4 [&_svg]:shrink-0 before:absolute before:-inset-2 before:content-[""] before:min-h-[44px] before:min-w-[44px]';

	const variants: Record<ButtonVariant, string> = {
		principal: 'bg-senal text-on-senal hover:bg-brand-hover active:bg-brand-active font-bold shadow-sm',
		brand: 'bg-brand text-white hover:bg-brand-hover active:bg-brand-active font-bold shadow-sm',
		// Secundario DIS-07: fondo paper-raised, borde 1px ink-400, hover ink-100.
		secondary: 'bg-paper-raised text-ink-900 hover:bg-ink-100 active:bg-ink-100',
		// Texto DIS-07: sin fondo, tinta ink-900, subrayado al hover.
		texto: 'bg-transparent text-ink-900 hover:underline shadow-none px-1',
		/** Alias histórico de `texto` (retrocompatibilidad). */
		ghost: 'bg-transparent text-ink-900 hover:underline shadow-none px-1',
		danger: 'bg-danger text-white hover:bg-danger/90 active:bg-danger/80 font-bold shadow-sm'
	};

	const sizes: Record<ButtonSize, string> = {
		sm: 'text-button-sm px-4 h-8',
		md: 'text-body px-4 h-10',
		lg: 'text-body-lg px-4 h-12 tracking-[-0.01em]'
	};
</script>

<button
	{type}
	class="{base} {variants[variant]} {variant === 'secondary' ? 'border border-ink-400' : 'border border-transparent'} {sizes[size]} {extra}"
	disabled={disabled || loading}
	aria-busy={loading || undefined}
	{...rest}
>
  <!-- Slot de icono siempre reservado (w-4): reposo y cargando miden igual. -->
 	<span class="inline-flex w-4 shrink-0 items-center justify-center" aria-hidden="true">
 		{#if loading}
 			<span
 				class="h-4 w-4 animate-spin rounded-full border-[1.5px] border-current border-t-transparent"
 			></span>
 		{/if}
 	</span>
 	<span class="inline-flex min-w-0 items-center gap-2">{@render children()}</span>
</button>
