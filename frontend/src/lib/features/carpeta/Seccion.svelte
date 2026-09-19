<script lang="ts">
	/**
	 * @component Seccion
	 * @description Una sección de la carpeta: título numerado + bloques
	 *              (párrafo, lista o tabla). Empieza en hoja nueva al imprimir.
	 */
	import type { Seccion } from '$lib/features/carpeta/contenido';
	import Membrete from '$lib/features/carpeta/Membrete.svelte';

	interface Props {
		/** Datos de la sección. */
		seccion: Seccion;
	}

	let { seccion }: Props = $props();
</script>

<section id={seccion.id} class="hoja">
	<Membrete />
	<h2>{seccion.numero}. {seccion.titulo}</h2>
	{#each seccion.bloques as bloque, i (i)}
		{#if bloque.tipo === 'parrafo'}
			<p>{bloque.texto}</p>
		{:else if bloque.tipo === 'lista'}
			<ul>
				{#each bloque.items as item (item)}
					<li>{item}</li>
				{/each}
			</ul>
		{:else}
			<div class="tabla-scroll">
				<table>
					<thead>
						<tr>
							{#each bloque.cabeza as col (col)}
								<th>{col}</th>
							{/each}
						</tr>
					</thead>
					<tbody>
						{#each bloque.filas as fila, fi (fi)}
							<tr>
								{#each fila as celda, ci (ci)}
									<td>{celda}</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	{/each}
</section>

<style>
	.hoja h2 {
		font-family: var(--font-display);
		font-size: var(--text-display);
		font-weight: 600;
		margin-bottom: 1rem;
		padding-bottom: 0.5rem;
		border-bottom: 2px solid var(--color-ink-900);
	}
	.hoja p {
		margin-bottom: 0.75rem;
		line-height: 1.6;
	}
	.hoja ul {
		list-style: disc;
		padding-left: 1.25rem;
		display: grid;
		gap: 0.35rem;
		margin-bottom: 0.75rem;
	}
	.tabla-scroll {
		overflow-x: auto;
		margin-bottom: 0.75rem;
	}
	.hoja table {
		width: 100%;
		border-collapse: collapse;
		font-size: var(--text-caption);
	}
	.hoja th,
	.hoja td {
		text-align: left;
		padding: 0.4rem 0.6rem;
		border-bottom: 1px solid var(--color-ink-300);
	}
	.hoja th {
		font-size: var(--text-micro);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--color-ink-600);
	}
	@media print {
		.hoja {
			break-before: page;
		}
		.hoja:first-child {
			break-before: auto;
		}
	}
</style>
