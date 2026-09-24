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
 * @prop {string} elegida - Slug de la categoría elegida ('Todas' para ver todas).
 * @prop {(slug: string) => void} onselect - Callback al seleccionar una categoría.
 */

	import { categorias } from '$lib/stores/categorias.svelte';

	interface Props {
		/** Slug de la categoría elegida, o 'Todas'. */
		elegida: string;
		/** Callback al seleccionar. */
		onselect: (slug: string) => void;
	}

	let { elegida, onselect }: Props = $props();
</script>

<nav class="flex items-center gap-1 overflow-x-auto" aria-label="Filtrar por categoría">
	<button
		class="type-kicker shrink-0 cursor-pointer border-b-2 py-2 px-1 whitespace-nowrap transition-colors {elegida ===
		'Todas'
			? 'border-ink-900 text-ink-900!'
			: 'border-transparent text-ink-600 hover:text-ink-900!'}"
		aria-pressed={elegida === 'Todas'}
		aria-current={elegida === 'Todas' ? 'page' : undefined}
		onclick={() => onselect('Todas')}
	>
		Todas
	</button>
	{#each categorias.list as c (c.slug)}
		<button
			class="type-kicker shrink-0 cursor-pointer border-b-2 py-2 px-1 whitespace-nowrap transition-colors {elegida ===
			c.slug
				? 'text-ink-900!'
				: 'border-transparent text-ink-600 hover:text-ink-900!'}"
			aria-pressed={elegida === c.slug}
			aria-current={elegida === c.slug ? 'page' : undefined}
			style="border-color: {elegida === c.slug ? categorias.acentoDe(c.slug) : 'transparent'};"
			onclick={() => onselect(c.slug)}
		>
			{c.label_es}
		</button>
	{/each}
</nav>
