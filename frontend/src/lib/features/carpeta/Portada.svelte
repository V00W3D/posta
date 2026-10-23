<!-- TYPE: Functional
ROLE: Carátula TFI en una página: marcas, título y ficha de datos.
RESPONSIBILITY: Renderizar solo portada con page:portada, sin header ni pie.
MAIN OPERATION: Marcas arriba, título al centro óptico y ficha de datos abajo; sin ornamentos.
-->
<script lang="ts">
	import type { Portada } from '$lib/features/carpeta/contenido/tipos';
	import facultyMark from '$lib/assets/utn-tuc.png';
	type Props = {
		portada: Portada;
	};
	let { portada }: Props = $props();
	// Propósito: carátula formal en 1 página exacta; falla si faltan datos obligatorios.
</script>

<section class="doc-portada" aria-label="Portada">
	<div class="doc-portada-marcas">
		<img
			class="doc-marca-utn"
			src={facultyMark}
			alt="UTN Facultad Regional Tucumán"
			width="1200"
			height="372"
			decoding="async"
		/>
		<svg class="doc-marca-posta" viewBox="0 0 48 48" role="img" aria-label="Posta, isotipo del proyecto">
			<circle cx="24" cy="24" r="22" fill="#f7f4ff" />
			<path
				d="M18.5 34V14.5h7.2a6.2 6.2 0 0 1 0 12.4H18.5"
				fill="none"
				stroke="#4b3be0"
				stroke-width="4.2"
				stroke-linecap="round"
				stroke-linejoin="round"
			/>
		</svg>
	</div>
	<div class="doc-portada-bloque">
		<p class="doc-portada-tipo">Trabajo Final Integrador</p>
		<h1 class="doc-portada-titulo">{portada.proyecto}</h1>
		<p class="doc-portada-sub">Red social de código abierto</p>
	</div>
	<dl class="doc-portada-datos">
		<div><dt>Autor</dt><dd>{portada.autor}</dd></div>
		<div><dt>Legajo</dt><dd>{portada.legajo} · DNI {portada.dni}</dd></div>
		<div><dt>Carrera</dt><dd>{portada.carrera}</dd></div>
		<div><dt>Institución</dt><dd>{portada.institucion}</dd></div>
		<div><dt>Tutores</dt><dd>{portada.tutor}</dd></div>
		<div><dt>Presentación</dt><dd>{portada.fecha}</dd></div>
	</dl>
</section>
