<script lang="ts">
	/**
	 * @component Badge
	 * @description Badge/tag reutilizable para categorías y etiquetas.
	 *              Color personalizable vía prop o heredado del design system.
	 *
	 * @prop {string} color - Color hex de acento (ej. accent_hex de la categoría).
	 * @prop {string} children - Texto del badge.
	 */

	import type { Snippet } from 'svelte';

	interface Props {
		color?: string;
		children: Snippet;
	}

	let { color = 'var(--color-brand)', children }: Props = $props();
</script>

<span
	class="inline-flex items-center rounded-full px-2 py-0.5 text-caption font-medium"
	style="background-color: {color}18; color: {color};"
>
	{@render children()}
</span>
