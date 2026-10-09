<!-- TYPE: Functional
ROLE: Hoja de aprobación del tribunal, al cierre del documento.
RESPONSIBILITY: Renderizar calificación, fecha de defensa y firmas.
MAIN OPERATION: Renderizar tabla de defensa y bloques de firma.
-->
<script lang="ts">
	import type { Portada } from '$lib/features/carpeta/contenido/tipos';
	type Props = {
		portada: Portada;
	};
	let { portada }: Props = $props();
	// Propósito: hoja de aprobación como última página; falla si faltan datos obligatorios.
</script>

<section class="doc-aprobacion" aria-label="Hoja de aprobación">
	<h2>Hoja de aprobación</h2>
	<p lang="es">
		El tribunal evaluador aprueba el Trabajo Final Integrador «{portada.proyecto}» presentado
		por {portada.autor} para la {portada.carrera}, {portada.institucion}, con la calificación
		que se indica y la fecha de defensa que se registra.
	</p>
	<table class="doc-datos">
		<tbody>
			<tr><th>Calificación</th><td>....... / 10 (..........................................)</td></tr>
			<tr><th>Fecha de defensa</th><td>....... / ....... / ..............</td></tr>
		</tbody>
	</table>
	<div class="doc-firmas">
		<div class="doc-firma">Presidente del tribunal — aclaración y firma</div>
		<div class="doc-firma">Vocal — aclaración y firma</div>
		<div class="doc-firma">Vocal — aclaración y firma</div>
		<div class="doc-firma">Tutor/a ({portada.tutor}) — aclaración y firma</div>
	</div>
</section>
