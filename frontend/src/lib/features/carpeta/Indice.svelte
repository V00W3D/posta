<script lang="ts">
	/**
	 * @component Indice
	 * @description Índice de la carpeta con anclas a cada sección.
	 */
	import type { Seccion } from '$lib/features/carpeta/contenido';
import Membrete from '$lib/features/carpeta/Membrete.svelte';

	interface Props {
		/** Secciones en orden. */
		secciones: Seccion[];
	}

	let { secciones }: Props = $props();
</script>

<nav class="hoja" aria-label="Índice de la carpeta">
	<Membrete />
	<h2>Índice</h2>
	<ol>
		{#each secciones as s (s.id)}
			<li>
				<a href="#{s.id}">
					<span>{s.numero}. {s.titulo}</span>
				</a>
			</li>
		{/each}
	</ol>
</nav>

<style>
	.hoja h2 {
		font-family: var(--font-display);
		font-size: var(--text-display);
		font-weight: 600;
		margin-bottom: 1rem;
	}
	.hoja ol {
		display: grid;
		gap: 0.35rem;
	}
	.hoja a {
		color: var(--color-ink-900);
		text-decoration: none;
	}
	.hoja a:hover {
		color: var(--color-brand);
		text-decoration: underline;
	}
</style>
