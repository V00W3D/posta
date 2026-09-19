<script lang="ts">
	/**
	 * @component Portada
	 * @description Carátula de la carpeta TFI: proyecto, autor, carrera,
	 *              institución, tutor y fecha, con la estética dossier.
	 */
	import type { Portada } from '$lib/features/carpeta/contenido/tipos';
import Membrete from '$lib/features/carpeta/Membrete.svelte';

	interface Props {
		/** Datos de portada. */
		portada: Portada;
	}

	let { portada }: Props = $props();

	const filas: [string, string][] = $derived([
		['Autor', portada.autor],
		['Carrera', portada.carrera],
		['Institución', portada.institucion],
		['Tutor/a', portada.tutor],
		['Fecha', portada.fecha]
	]);
</script>

<section class="hoja portada">
	<Membrete />
	<div class="cuerpo">
		<p class="type-kicker">Trabajo Final Integrador · Carpeta de presentación</p>
		<h1 class="font-display">{portada.proyecto}</h1>
		<dl>
			{#each filas as [k, v] (k)}
				<div>
					<dt>{k}</dt>
					<dd>{v}</dd>
				</div>
			{/each}
		</dl>
	</div>
</section>

<style>
	.portada {
		min-height: 80vh;
		display: flex;
		flex-direction: column;
	}
	.portada .cuerpo {
		flex: 1;
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 1.5rem;
	}
	.portada h1 {
		font-size: 2.5rem;
		line-height: 1.1;
		letter-spacing: -0.015em;
	}
	.portada dl {
		display: grid;
		gap: 0.4rem;
		border-top: 2px solid var(--color-ink-900);
		padding-top: 1rem;
		max-width: 36rem;
	}
	.portada dl > div {
		display: grid;
		grid-template-columns: 9rem 1fr;
		gap: 1rem;
	}
	.portada dt {
		font-size: var(--text-micro);
		font-weight: 600;
		letter-spacing: 0.09em;
		text-transform: uppercase;
		color: var(--color-ink-600);
	}
</style>
