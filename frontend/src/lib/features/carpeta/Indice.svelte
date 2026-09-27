<!-- TYPE: Functional
ROLE: Índice paginado con puntos guía y listas de figuras y tablas.
RESPONSIBILITY: Listar secciones con destino de página y catálogos numerados automáticamente.
MAIN OPERATION: Renderizar índice con puntos guía y target-counter para páginas reales.
-->
<script lang="ts">
	import type { Seccion } from '$lib/features/carpeta/contenido/tipos';
	import { mapaNumeracion } from '$lib/features/carpeta/contenido/numeracion';
	interface Props {
		secciones: Seccion[];
	}
	let { secciones }: Props = $props();
	const nums = $derived(mapaNumeracion());
	// Propósito: navegación con numeración automática; falla si faltan ids.
</script>

<nav class="doc-indice" aria-label="Índice">
	<h2>Índice</h2>
	<ol>
		{#each secciones as s (s.id)}
			<li>
				<a href="#{s.id}"><span>{s.numero}. {s.titulo}</span><span class="doc-puntos"></span></a>
				{#if s.subsecciones}
					<ol>
						{#each s.subsecciones as sub (sub.id)}
							<li>
								<a href="#{sub.id}"
									><span>{sub.numero} {sub.titulo}</span><span class="doc-puntos"></span></a
								>
							</li>
						{/each}
					</ol>
				{/if}
			</li>
		{/each}
	</ol>
	<div class="doc-indice-listas">
		<h3>Lista de figuras</h3>
		<ol>
			{#each [...nums.figuras.entries()] as [id, n] (id)}<li>
					<a href="#{id}">Figura {n}</a>
				</li>{/each}
		</ol>
		<h3>Lista de tablas</h3>
		<ol>
			{#each [...nums.tablas.entries()] as [id, n] (id)}<li>
					<a href="#{id}">Tabla {n}</a>
				</li>{/each}
		</ol>
	</div>
</nav>
