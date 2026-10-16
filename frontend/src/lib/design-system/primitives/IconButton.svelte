<script lang="ts">
	/**
	 * @component IconButton
	 * @description Botón solo-icono (28px desktop, 44px táctil): una sola forma
	 *              de acción icónica en toda la app. Sin texto, sin subrayado.
	 */
	import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';

	type Props = {
		icon: IconName;
	label: string;
		tamano?: 16 | 20 | 24;
		color?: string;
		bg?: string;
		onclick?: (e: MouseEvent) => void;
		extra?: string;
	};

	let { icon, label, tamano = 16, color, bg, onclick, extra = '' }: Props = $props();
	const tint = $derived([color ? `color: ${color}` : '', bg ? `background: ${bg}` : ''].filter(Boolean).join('; ') || undefined);
</script>

<button
	type="button"
	class="boton-icono round-md {extra}"
	aria-label={label}
	style={tint}
	onclick={(e) => onclick?.(e)}
>
	<Icon name={icon} tamano={tamano} decorativo />
</button>

<style>
	.boton-icono {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 28px;
		min-height: 28px;
		color: var(--color-ink-600);
		transition: background-color var(--duration-fast) var(--ease-out), color var(--duration-fast) var(--ease-out);
	}
	.boton-icono:hover {
		color: var(--color-ink-900);
		background-color: var(--color-ink-100);
	}
	@media (hover: none) {
		.boton-icono {
			min-width: 44px;
			min-height: 44px;
		}
	}
</style>
