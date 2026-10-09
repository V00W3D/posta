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
	<div class="doc-portada-bloque">
		<svg class="doc-portada-grafo" viewBox="0 0 400 220" aria-hidden="true">
			<g stroke="currentColor" stroke-width="1.5">
				<line x1="200" y1="110" x2="110" y2="60" />
				<line x1="200" y1="110" x2="290" y2="60" />
				<line x1="200" y1="110" x2="90" y2="140" />
				<line x1="200" y1="110" x2="310" y2="140" />
				<line x1="200" y1="110" x2="150" y2="180" />
				<line x1="200" y1="110" x2="250" y2="180" />
				<line x1="200" y1="110" x2="200" y2="30" />
				<line x1="200" y1="110" x2="200" y2="195" />
				<line x1="110" y1="60" x2="200" y2="30" />
				<line x1="290" y1="60" x2="200" y2="30" />
				<line x1="90" y1="140" x2="150" y2="180" />
				<line x1="310" y1="140" x2="250" y2="180" />
			</g>
			<g fill="currentColor">
				<circle cx="200" cy="110" r="6" />
				<circle cx="110" cy="60" r="4" />
				<circle cx="290" cy="60" r="4" />
				<circle cx="90" cy="140" r="4" />
				<circle cx="310" cy="140" r="4" />
				<circle cx="150" cy="180" r="4" />
				<circle cx="250" cy="180" r="4" />
				<circle cx="200" cy="30" r="4" />
				<circle cx="200" cy="195" r="4" />
			</g>
		</svg>
		<h1 class="doc-portada-titulo">{portada.proyecto}</h1>
		<p class="doc-portada-sub">Red social de publicaciones estructuradas</p>
	</div>
	<div class="doc-portada-firma">
		<p class="doc-portada-autor">{portada.autor}</p>
		<p class="doc-portada-datos">Legajo {portada.legajo} · DNI {portada.dni}</p>
	</div>
</section>
