<!-- TYPE: Functional
ROLE: Carátula TFI en una página: carrera, tutores, marcas, título y firma.
RESPONSIBILITY: Renderizar solo portada con page:portada, sin header ni pie.
MAIN OPERATION: Componer bloques de carrera arriba, marcas UTN+Posta al centro y firma abajo.
-->
<script lang="ts">
	import type { Portada } from '$lib/features/carpeta/contenido/tipos';
	import facultyMark from '$lib/assets/utn-tuc.png';
	import projectMark from '$lib/assets/posta-logo.png';
	type Props = {
		portada: Portada;
	};
	let { portada }: Props = $props();
	// Propósito: carátula formal en 1 página exacta; falla si faltan datos obligatorios.
</script>

<section class="doc-portada" aria-label="Portada">
	<p class="doc-portada-carrera">{portada.carrera}</p>
	<p class="doc-portada-tutores">Tutores: {portada.tutor}</p>
	<div class="doc-portada-marcas">
		<img
			class="doc-marca-utn"
			src={facultyMark}
			alt="UTN Facultad Regional Tucumán"
			decoding="async"
		/>
		<span class="doc-portada-mas" aria-hidden="true">+</span>
		<img
			class="doc-marca-posta"
			src={projectMark}
			alt="Posta, isotipo del proyecto"
			width="216"
			height="216"
			decoding="async"
		/>
	</div>
	<h1 class="doc-portada-titulo">{portada.proyecto}</h1>
	<p class="doc-portada-sub">Red social de publicaciones estructuradas</p>
	<div class="doc-portada-firma">
		<p class="doc-portada-autor">{portada.autor}</p>
		<p class="doc-portada-datos">Legajo {portada.legajo} · DNI {portada.dni}</p>
	</div>
</section>
