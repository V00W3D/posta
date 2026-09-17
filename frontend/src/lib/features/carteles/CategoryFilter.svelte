<script lang="ts">
	/**
	 * @component CategoryFilter
	 * @description Filtro de categorías por tabs/chips — se genera desde el
	 *              store de categorías. Cada chip usa el accent-color de su
	 *              categoría como borde/punto, no como fondo sólido.
	 *
	 * @prop {string} selected - Slug de la categoría seleccionada ('Todas' para ver todas).
	 * @prop {(slug: string) => void} onselect - Callback al seleccionar una categoría.
	 */

	import { getCategorias, accentDe } from '$lib/stores/categorias.svelte';

	interface Props {
		/** Slug de la categoría seleccionada, o 'Todas'. */
		selected: string;
		/** Callback al seleccionar. */
		onselect: (slug: string) => void;
	}

	let { selected, onselect }: Props = $props();
</script>

<div class="flex gap-2 overflow-x-auto pb-1">
	<button
		class="whitespace-nowrap rounded-[var(--radius-sm)] border px-3 py-1.5 text-body transition-colors cursor-pointer
			{selected === 'Todas'
				? 'border-brand bg-brand text-white'
				: 'border-ink-300 bg-paper-raised text-ink-600 hover:bg-brand-soft'}"
		onclick={() => onselect('Todas')}
	>
		Todas
	</button>
	{#each getCategorias() as c (c.slug)}
		<button
			class="whitespace-nowrap rounded-[var(--radius-sm)] border px-3 py-1.5 text-body transition-colors cursor-pointer
				{selected === c.slug
					? 'bg-brand-soft text-ink-900'
					: 'border-ink-300 bg-paper-raised text-ink-600 hover:bg-brand-soft'}"
			style={selected === c.slug ? `border-color: {accentDe(c.slug)}40` : ''}
			onclick={() => onselect(c.slug)}
		>
			{c.label_es}
		</button>
	{/each}
</div>
