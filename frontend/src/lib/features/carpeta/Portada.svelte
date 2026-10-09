<!-- TYPE: Functional
ROLE: Carátula TFI en una página: institución, tutores, marca, título y firma.
RESPONSIBILITY: Renderizar solo portada con page:portada, sin header ni pie.
MAIN OPERATION: Componer bloques institucionales arriba, marca+título al centro y firma abajo.
-->
<script lang="ts">
	import type { Portada } from '$lib/features/carpeta/contenido/tipos';
	import projectMark from '$lib/assets/posta-logo.png';
	type Props = {
		portada: Portada;
	};
	let { portada }: Props = $props();
	// Propósito: carátula formal en 1 página exacta; falla si faltan datos obligatorios.
</script>

<section class="doc-portada" aria-label="Portada">
	<p class="doc-portada-inst">{portada.institucion}</p>
	<p class="doc-portada-carrera">{portada.carrera}</p>
	<p class="doc-portada-tutores">Tutores: {portada.tutor}</p>
	<img
		class="doc-portada-posta"
		src={projectMark}
		alt="Posta, isotipo del proyecto"
		width="160"
		height="160"
		decoding="async"
	/>
	<h1 class="doc-portada-titulo">{portada.proyecto}</h1>
	<p class="doc-portada-sub">Red social de publicaciones estructuradas</p>
	<div class="doc-portada-firma">
		<p class="doc-portada-autor">{portada.autor}</p>
		<p class="doc-portada-datos">Legajo {portada.legajo} · DNI {portada.dni}</p>
	</div>
</section>
