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

	type Props = {
		/** Slug de la categoría elegida, o 'Todas'. */
		elegida: string;
		/** Callback al seleccionar. */
		onselect: (slug: string) => void;
	};

	let { elegida, onselect }: Props = $props();
</script>

<nav class="flex flex-wrap items-center gap-2" aria-label="Filtrar por categoría">
	<button
		class="sello shrink-0 cursor-pointer px-3 py-1 text-micro font-bold tracking-widest uppercase transition-transform {elegida ===
		'Todas'
			? 'sello-activo'
			: ''}"
		aria-pressed={elegida === 'Todas'}
		aria-current={elegida === 'Todas' ? 'page' : undefined}
		onclick={() => onselect('Todas')}
	>
		Todas
	</button>
	{#each categorias.getList() as c, idx (c.slug)}
		<button
			class="sello shrink-0 cursor-pointer px-3 py-1 text-micro font-bold tracking-widest uppercase transition-transform {elegida ===
			c.slug
				? 'sello-activo'
				: ''}"
			aria-pressed={elegida === c.slug}
			aria-current={elegida === c.slug ? 'page' : undefined}
			style="--sello-color: {categorias.acentoDe(c.slug)}; rotate: {(idx % 2 === 0 ? -1 : 1) *
				1.2}deg;"
			onclick={() => onselect(c.slug)}
		>
			{c.label_es}
		</button>
	{/each}
</nav>

<style>
	/* Sello de goma: borde grueso del color de la categoría, leve rotación,
	 * tinta del mismo color; activo = relleno suave + sombra de sello. */
	.sello {
		border: 2px solid var(--sello-color, var(--color-ink-900));
		border-radius: var(--radius-md);
		color: var(--sello-color, var(--color-ink-900));
		background: transparent;
	}
	.sello:hover {
		transform: translateY(-1px);
	}
	.sello-activo {
		background: color-mix(in srgb, var(--sello-color, var(--color-ink-900)) 14%, transparent);
		box-shadow: inset 0 0 0 1px var(--sello-color, var(--color-ink-900));
	}
	@media (prefers-reduced-motion: reduce) {
		.sello {
			transition: none;
		}
		.sello:hover {
			transform: none;
		}
	}
</style>
