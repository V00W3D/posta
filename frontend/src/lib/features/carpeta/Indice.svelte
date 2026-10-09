<!-- TYPE: Functional
ROLE: Índice paginado con jerarquía y listas de figuras y tablas tituladas.
RESPONSIBILITY: Listar secciones, figuras y tablas; los números de página los inyecta +page.svelte tras paginar.
MAIN OPERATION: Renderizar entradas con puntos guía y span.doc-pag-num vacío que el JS rellena.
-->
<script lang="ts">
	import type { Seccion } from '$lib/features/carpeta/contenido/tipos';
	import { leyendaDe, mapaNumeracion } from '$lib/features/carpeta/contenido/numeracion';
	type Props = {
		secciones: Seccion[];
	};
	let { secciones }: Props = $props();
	const nums = $derived(mapaNumeracion());
	// Propósito: navegación con numeración automática; falla si faltan ids.
</script>

<nav class="doc-indice" aria-label="Índice">
	<h2>Índice</h2>
	<ol class="doc-indice-secciones">
		{#each secciones as s (s.id)}
			<li>
				<a href="#{s.id}"
					><span class="doc-indice-titulo">{s.numero}. {s.title}</span><span class="doc-puntos"></span
					><span class="doc-pag-num"></span></a
				>
				{#if s.subsecciones}
					<ol>
						{#each s.subsecciones as sub (sub.id)}
							<li>
								<a href="#{sub.id}"
									><span>{sub.numero} {sub.title}</span><span class="doc-puntos"></span
									><span class="doc-pag-num"></span></a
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
					<a href="#{id}"
						><span>Figura {n} — {leyendaDe(id)}</span><span class="doc-puntos"></span
						><span class="doc-pag-num"></span></a
					>
				</li>{/each}
		</ol>
		<h3>Lista de tablas</h3>
		<ol>
			{#each [...nums.tablas.entries()] as [id, n] (id)}<li>
					<a href="#{id}"
						><span>Tabla {n} — {leyendaDe(id)}</span><span class="doc-puntos"></span
						><span class="doc-pag-num"></span></a
					>
				</li>{/each}
		</ol>
	</div>
</nav>
