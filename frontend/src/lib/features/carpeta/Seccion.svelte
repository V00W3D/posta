<script lang="ts">
	/**
	 * @component Seccion
	 * @description Una sección de la carpeta: título numerado, bloques
	 *              (párrafo, lista, subtítulo, tabla, figura, código, nota,
	 *              cita) y subsecciones numeradas. Empieza en hoja nueva.
	 */
	import type { Bloque, Seccion } from '$lib/features/carpeta/contenido/tipos';
	import { FIGURAS } from '$lib/features/carpeta/contenido/figuras';
	import Membrete from '$lib/features/carpeta/Membrete.svelte';
	import TechIcon from '$lib/features/carpeta/TechIcon.svelte';

	interface Props {
		/** Datos de la sección. */
		seccion: Seccion;
	}

	let { seccion }: Props = $props();
</script>

{#snippet bloques(bloques: Bloque[])}
	{#each bloques as bloque, i (i)}
		{#if bloque.tipo === 'parrafo'}
			<p>{bloque.texto}</p>
		{:else if bloque.tipo === 'lista'}
			<ul>
				{#each bloque.items as item (item)}
					<li>{item}</li>
				{/each}
			</ul>
		{:else if bloque.tipo === 'subtitulo'}
			<h4>{bloque.texto}</h4>
		{:else if bloque.tipo === 'tabla'}
			<div class="tabla-scroll">
				<table>
					{#if bloque.leyenda}<caption>{bloque.leyenda}</caption>{/if}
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
									<td>
										{#if typeof celda === 'string'}
											{celda}
										{:else}
											<span class="celda-icono">
												{#if celda.icono}
													<TechIcon icono={celda.icono} nombre={celda.texto} size={15} />
												{/if}
												{celda.texto}
											</span>
										{/if}
									</td>
								{/each}
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{:else if bloque.tipo === 'figura'}
			<figure>
				{@html FIGURAS[bloque.svg] ?? ''}
				<figcaption>
					{bloque.leyenda}{#if bloque.fuente} <span>({bloque.fuente})</span>{/if}
				</figcaption>
			</figure>
		{:else if bloque.tipo === 'codigo'}
			<pre><code data-lenguaje={bloque.lenguaje}>{bloque.texto}</code></pre>
		{:else if bloque.tipo === 'nota'}
			<aside class="nota">{bloque.texto}</aside>
		{:else if bloque.tipo === 'cita'}
			<blockquote>
				{bloque.texto}
				<cite>— {bloque.fuente}</cite>
			</blockquote>
		{:else if bloque.tipo === 'salto'}
			<div class="salto"></div>
		{/if}
	{/each}
{/snippet}

<section id={seccion.id} class="hoja">
	<Membrete />
	<h2>{seccion.numero}. {seccion.titulo}</h2>
	{@render bloques(seccion.bloques)}
	{#if seccion.subsecciones}
		{#each seccion.subsecciones as sub (sub.id)}
			<section id={sub.id} class="sub">
				<h3>{sub.numero} {sub.titulo}</h3>
				{@render bloques(sub.bloques)}
			</section>
		{/each}
	{/if}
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
	.hoja h3 {
		font-family: var(--font-display);
		font-size: var(--text-body-lg);
		font-weight: 600;
		margin: 1.25rem 0 0.6rem;
	}
	.hoja h4 {
		font-size: var(--text-body);
		font-weight: 600;
		margin: 1rem 0 0.4rem;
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
	.hoja caption {
		text-align: left;
		font-weight: 600;
		padding-bottom: 0.4rem;
	}
	.hoja th,
	.hoja td {
		text-align: left;
		padding: 0.4rem 0.6rem;
		border-bottom: 1px solid var(--color-ink-300);
		vertical-align: top;
	}
	.hoja th {
		font-size: var(--text-micro);
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--color-ink-600);
	}
	.celda-icono {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}
	.hoja figure {
		margin: 0 0 0.75rem;
	}
	.hoja figure svg {
		max-width: 100%;
		height: auto;
	}
	.hoja figcaption {
		font-size: var(--text-caption);
		color: var(--color-ink-600);
		margin-top: 0.3rem;
	}
	.hoja pre {
		background: var(--color-paper-raised);
		border: 1px solid var(--color-ink-300);
		border-radius: var(--radius-xs);
		padding: 0.75rem 1rem;
		overflow-x: auto;
		font-size: var(--text-caption);
		margin-bottom: 0.75rem;
	}
	.hoja code {
		font-family: ui-monospace, monospace;
	}
	.nota {
		border-left: 2px solid var(--color-brand);
		padding-left: 0.75rem;
		color: var(--color-ink-700);
		margin-bottom: 0.75rem;
	}
	.hoja blockquote {
		border-left: 2px solid var(--color-ink-300);
		padding-left: 0.75rem;
		font-style: italic;
		margin-bottom: 0.75rem;
	}
	.hoja blockquote cite {
		display: block;
		font-style: normal;
		font-size: var(--text-caption);
		color: var(--color-ink-600);
	}
	.salto {
		break-after: page;
	}
	.sub {
		margin-top: 0.5rem;
	}
	@media print {
		.hoja {
			break-before: page;
		}
		.hoja:first-child {
			break-before: auto;
		}
		.hoja tr {
			break-inside: avoid;
		}
		.hoja figure {
			break-inside: avoid;
		}
	}
</style>
