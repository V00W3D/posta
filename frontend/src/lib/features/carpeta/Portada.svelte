<!-- TYPE: Functional
ROLE: Portada APA 7 (trabajo de estudiante) para la carpeta TFI.
RESPONSIBILITY: Título, autor, afiliación, materia, tutor y fecha, centrados.
MAIN OPERATION: Una página Letter con interlineado doble y sin ornamentos.
-->
<script lang="ts">
	import utnLogo from '$lib/assets/utn-tuc.png';
	import type { Portada } from '$lib/features/carpeta/contenido/tipos';
	type Props = { portada: Portada };
	let { portada }: Props = $props();
</script>

<section class="doc-portada" id="portada" aria-label="Portada">
	<div class="doc-portada-logos">
		<img class="doc-portada-logo" src={utnLogo} alt="UTN Facultad Regional Tucumán" />
		<img class="doc-portada-logo" src="/logos/posta-header.png" alt="Posta" />
	</div>
	<h1 class="doc-portada-titulo">{portada.proyecto}: {portada.subtitulo}</h1>
	<p class="doc-portada-dato">{portada.autor}</p>
	{#if portada.legajo}<p class="doc-portada-dato">Legajo {portada.legajo}</p>{/if}
	<p class="doc-portada-dato">{portada.institucion}</p>
	<p class="doc-portada-dato">{portada.carrera}</p>
	<p class="doc-portada-dato">Trabajo Final Integrador (TFI) — Plan 2024</p>
	<p class="doc-portada-dato">Institución vinculante: no corresponde (TFI sin cliente real ni convenio)</p>
	<p class="doc-portada-dato">Tutor: {portada.tutor}</p>
	<p class="doc-portada-dato">{portada.fecha}</p>
</section>
