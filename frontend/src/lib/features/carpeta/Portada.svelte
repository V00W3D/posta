<!-- TYPE: Functional
ROLE: Carátula TFI en una página con tabla de datos y logos en uso.
RESPONSIBILITY: Renderizar portada con page:portada sin header ni pie, jerarquía editorial.
MAIN OPERATION: Renderizar portada institucional (logo, título, subtítulo, tabla datos, logos).
-->
<script lang="ts">
	import type { Portada } from '$lib/features/carpeta/contenido/tipos';
	import { TECNOLOGIAS_EN_USO } from '$lib/features/carpeta/contenido/tecnologias';
	import TechIcon from '$lib/features/carpeta/TechIcon.svelte';
	import logoUtn from '$lib/assets/utn-tuc.png';
	interface Props {
		portada: Portada;
	}
	let { portada }: Props = $props();
	// Propósito: carátula institucional en 1 página exacta; falla si faltan datos obligatorios.
</script>

<section class="doc-portada" aria-label="Portada">
	<img
		class="doc-portada-logo"
		src={logoUtn}
		alt="UTN Facultad Regional Tucumán"
		width="220"
		height="80"
		decoding="async"
	/>
	<p class="doc-kicker">Trabajo Final Integrador · Carpeta de presentación</p>
	<h1 class="doc-portada-titulo">{portada.proyecto}</h1>
	<p class="doc-portada-sub">
		Cartelera hiperlocal verificada para comunidades barriales — API, cliente y base de datos
		propios.
	</p>
	<table class="doc-datos">
		<tbody>
			<tr><th>Autor</th><td>{portada.autor}</td></tr>
			<tr><th>Legajo</th><td>[COMPLETAR: legajo]</td></tr>
			<tr><th>Carrera / Plan</th><td>{portada.carrera}</td></tr>
			<tr><th>Materia</th><td>PPS-TFI</td></tr>
			<tr><th>Institución</th><td>{portada.institucion}</td></tr>
			<tr><th>Tutor/a</th><td>{portada.tutor}</td></tr>
			<tr><th>Fecha</th><td>{portada.fecha}</td></tr>
			<tr><th>Versión</th><td>[COMPLETAR: versión del documento]</td></tr>
		</tbody>
	</table>
	<div class="doc-logos" aria-label="Tecnologías en uso">
		{#each TECNOLOGIAS_EN_USO as t, i (i)}
			<span class="doc-chip"
				><TechIcon icono={t.icono} nombre={t.nombre} size={16} /> {t.nombre} {t.version}</span
			>
		{/each}
	</div>
	<p class="doc-portada-ano">Año lectivo 2026</p>
</section>
