<script lang="ts">
	/**
	 * @component CategoryFilter
	 * @description Navegación de secciones estilo diario — tabs subrayados en
	 *              versalitas trackeadas, no pastillas rellenas. Cada tab usa
	 *              el accent-color de su categoría como subrayado al estar
	 *              activo, imitando la navegación de secciones de un diario
	 *              ("POLÍTICA · DEPORTES · ECONOMÍA") en vez de un filtro de
	 *              app genérica.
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

<nav class="flex items-center gap-1 overflow-x-auto" aria-label="Filtrar por categoría">
	<button
		class="type-kicker shrink-0 cursor-pointer border-b-2 py-2 px-1 whitespace-nowrap transition-colors {selected ===
		'Todas'
			? 'border-ink-900 text-ink-900!'
			: 'border-transparent text-ink-600 hover:text-ink-900!'}"
		onclick={() => onselect('Todas')}
	>
		Todas
	</button>
	{#each getCategorias() as c (c.slug)}
		<button
			class="type-kicker shrink-0 cursor-pointer border-b-2 py-2 px-1 whitespace-nowrap transition-colors {selected ===
			c.slug
				? 'text-ink-900!'
				: 'border-transparent text-ink-600 hover:text-ink-900!'}"
			style={selected === c.slug ? `border-color: ${accentDe(c.slug)};` : ''}
			onclick={() => onselect(c.slug)}
		>
			{c.label_es}
		</button>
	{/each}
</nav>
