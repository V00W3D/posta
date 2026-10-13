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
	<svg class="doc-portada-fondo" viewBox="0 0 178 254" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
		<g stroke="currentColor" stroke-width="0.5">
			<line x1="60.5" y1="43.9" x2="28.1" y2="61.1" />
			<line x1="60.5" y1="43.9" x2="31.4" y2="36.0" />
			<line x1="60.5" y1="43.9" x2="96.7" y2="22.9" />
			<line x1="113.5" y1="25.2" x2="166.2" y2="19.1" />
			<line x1="113.5" y1="25.2" x2="96.7" y2="22.9" />
			<line x1="113.5" y1="25.2" x2="126.2" y2="76.5" />
			<line x1="94.8" y1="95.0" x2="101.5" y2="102.4" />
			<line x1="94.8" y1="95.0" x2="111.5" y2="96.6" />
			<line x1="94.8" y1="95.0" x2="81.4" y2="79.3" />
			<line x1="17.4" y1="128.8" x2="14.1" y2="111.2" />
			<line x1="17.4" y1="128.8" x2="37.3" y2="146.4" />
			<line x1="14.1" y1="111.2" x2="37.3" y2="146.4" />
			<line x1="19.3" y1="29.6" x2="31.4" y2="36.0" />
			<line x1="19.3" y1="29.6" x2="17.7" y2="57.0" />
			<line x1="76.8" y1="204.8" x2="109.6" y2="233.6" />
			<line x1="76.8" y1="204.8" x2="58.0" y2="202.2" />
			<line x1="76.8" y1="204.8" x2="93.1" y2="216.3" />
			<line x1="28.1" y1="61.1" x2="31.4" y2="36.0" />
			<line x1="28.1" y1="61.1" x2="17.7" y2="57.0" />
			<line x1="109.6" y1="233.6" x2="136.7" y2="174.4" />
			<line x1="109.6" y1="233.6" x2="93.1" y2="216.3" />
			<line x1="101.5" y1="102.4" x2="111.5" y2="96.6" />
			<line x1="101.5" y1="102.4" x2="118.2" y2="109.8" />
			<line x1="101.5" y1="102.4" x2="81.4" y2="79.3" />
			<line x1="166.2" y1="19.1" x2="166.8" y2="36.1" />
			<line x1="147.1" y1="76.9" x2="111.5" y2="96.6" />
			<line x1="147.1" y1="76.9" x2="126.2" y2="76.5" />
			<line x1="147.1" y1="76.9" x2="166.8" y2="36.1" />
			<line x1="31.4" y1="36.0" x2="17.7" y2="57.0" />
			<line x1="58.0" y1="202.2" x2="93.1" y2="216.3" />
			<line x1="37.3" y1="146.4" x2="58.9" y2="147.4" />
			<line x1="37.3" y1="146.4" x2="47.5" y2="144.7" />
			<line x1="111.5" y1="96.6" x2="118.2" y2="109.8" />
			<line x1="111.5" y1="96.6" x2="126.2" y2="76.5" />
			<line x1="58.9" y1="147.4" x2="47.5" y2="144.7" />
			<line x1="136.7" y1="174.4" x2="93.1" y2="216.3" />
		</g>
		<g fill="currentColor">
			<circle cx="60.5" cy="43.9" r="2.2" />
			<circle cx="113.5" cy="25.2" r="1.4" />
			<circle cx="94.8" cy="95.0" r="1.4" />
			<circle cx="17.4" cy="128.8" r="1.4" />
			<circle cx="14.1" cy="111.2" r="1.4" />
			<circle cx="19.3" cy="29.6" r="1.4" />
			<circle cx="76.8" cy="204.8" r="1.4" />
			<circle cx="28.1" cy="61.1" r="1.4" />
			<circle cx="109.6" cy="233.6" r="1.4" />
			<circle cx="101.5" cy="102.4" r="1.4" />
			<circle cx="166.2" cy="19.1" r="1.4" />
			<circle cx="147.1" cy="76.9" r="1.4" />
			<circle cx="31.4" cy="36.0" r="1.4" />
			<circle cx="58.0" cy="202.2" r="1.4" />
			<circle cx="37.3" cy="146.4" r="1.4" />
			<circle cx="111.5" cy="96.6" r="1.4" />
			<circle cx="96.7" cy="22.9" r="1.4" />
			<circle cx="17.7" cy="57.0" r="1.4" />
			<circle cx="118.2" cy="109.8" r="1.4" />
			<circle cx="58.9" cy="147.4" r="1.4" />
			<circle cx="81.4" cy="79.3" r="1.4" />
			<circle cx="136.7" cy="174.4" r="1.4" />
			<circle cx="47.5" cy="144.7" r="1.4" />
			<circle cx="93.1" cy="216.3" r="1.4" />
			<circle cx="126.2" cy="76.5" r="1.4" />
			<circle cx="166.8" cy="36.1" r="1.4" />
		</g>
	</svg>
	<img
		class="doc-marca-utn"
		src={facultyMark}
		alt="UTN Facultad Regional Tucumán"
		width="1200"
		height="372"
		decoding="async"
	/>
	<p class="doc-portada-carrera">{portada.carrera}</p>
	<p class="doc-portada-tutores">Tutores: {portada.tutor}</p>
	<div class="doc-portada-marcas">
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
		<p class="doc-portada-sub">Red social de código abierto</p>
	</div>
	<div class="doc-portada-faja">
		<p class="doc-portada-autor">{portada.autor}</p>
		<p class="doc-portada-datos">Legajo {portada.legajo} · DNI {portada.dni}</p>
	</div>
</section>
