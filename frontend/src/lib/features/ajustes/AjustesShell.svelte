<script lang="ts">
	/**
	 * @component AjustesShell
	 * @description Armazón UI-11 de /ajustes: cabecera (título, buscador, guardado),
	 *              menú 220px, sección 560px en tarjetas, ayuda 280px y pie con versión.
	 */
	import { goto } from '$app/navigation';
	import { browser } from '$app/environment';
	import EditarPerfil from '$lib/features/world/EditarPerfil.svelte';
	import MisDatos from '$lib/features/world/MisDatos.svelte';
	import ListaAtributos from '$lib/features/world/ListaAtributos.svelte';
	import { createResource } from '$lib/core/async.svelte';
	import { worldApi } from '$lib/features/world/api';
	import PrivacidadAjustes from '$lib/features/ajustes/PrivacidadAjustes.svelte';
	import SeguridadResumen from '$lib/features/ajustes/SeguridadResumen.svelte';
	import AparienciaAjustes from '$lib/features/ajustes/AparienciaAjustes.svelte';
	import ExportarDatos from '$lib/features/ajustes/ExportarDatos.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
	import {
		AJUSTES_SECCIONES,
		AYUDA_AJUSTES,
		APP_VERSION,
		filtrarSecciones,
		moverSeccion,
		urlSeccion,
		type AjusteSeccionId
	} from '$lib/features/ajustes/secciones';

	let { seccion }: { seccion: AjusteSeccionId } = $props();

	let q = $state('');
	let datosAbiertos = $state(false);
	let sucio = $derived(datosAbiertos);
	// Vista previa de lectura: usa el mismo ListaAtributos que el perfil (UI-13).
	const previos = createResource(worldApi.misAtributos);

	const visibles = $derived(filtrarSecciones(q));
	const ayuda = $derived(AYUDA_AJUSTES[seccion]);
	const indice = $derived(AJUSTES_SECCIONES.findIndex((s) => s.id === seccion));

	function ir(id: AjusteSeccionId) {
		void goto(urlSeccion(id));
	}

	// Propósito: teclado entre secciones (←/→ e Inicio/Fin) sin salir del tablist.
	function alTeclado(e: KeyboardEvent) {
		let d: 1 | -1 | null = null;
		if (e.key === 'ArrowRight') d = 1;
		else if (e.key === 'ArrowLeft') d = -1;
		else if (e.key === 'Home' || e.key === 'End') {
			const i = e.key === 'Home' ? 0 : AJUSTES_SECCIONES.length - 1;
			e.preventDefault();
			ir(AJUSTES_SECCIONES[i].id);
			document.getElementById(`tab-${AJUSTES_SECCIONES[i].id}`)?.focus();
			return;
		}
		if (d === null) return;
		e.preventDefault();
		const n = moverSeccion(indice, d, AJUSTES_SECCIONES.length);
		ir(AJUSTES_SECCIONES[n].id);
		document.getElementById(`tab-${AJUSTES_SECCIONES[n].id}`)?.focus();
	}

	function descartar() {
		datosAbiertos = false;
	}

	if (browser) {
		window.addEventListener('beforeunload', (e) => {
			if (sucio) e.preventDefault();
		});
	}
</script>

<svelte:head><title>Ajustes — Posta</title></svelte:head>

<div class="mx-auto w-full max-w-6xl px-3 py-4">
	<!-- AI · AC · AD -->
	<div data-cabecera-contenido class="flex flex-wrap items-center gap-3">
		<h1 class="font-display text-xl font-bold text-ink-900">AJUSTES</h1>
		<div class="mx-auto w-full max-w-sm sm:w-auto sm:flex-1">
			<label class="sr-only" for="buscar-ajuste">Buscar un ajuste</label>
			<input
				id="buscar-ajuste"
				type="search"
				placeholder="Buscar un ajuste…"
				bind:value={q}
				class="w-full rounded-md border border-ink-300 bg-paper-raised px-3 py-2 text-body"
			/>
		</div>
		<div class="flex items-center gap-2 text-body" role="status" aria-live="polite">
			{#if sucio}
				<span class="font-bold text-amber-700">Cambios sin guardar</span>
				<Button variant="secondary" onclick={descartar}>Descartar</Button>
				<a href="/cuenta" class="rounded-md bg-brand px-3 py-2 font-bold text-white">Guardar</a>
			{:else}
				<span class="font-bold text-green-700"><Icono nombre="Check" /> Guardado</span>
			{/if}
		</div>
	</div>

	<div class="mt-4 flex items-start gap-6">
		<!-- CI: menú 220px -->
		<nav aria-label="Secciones de ajustes" class="w-full shrink-0 lg:w-[220px]">
			<div
				role="tablist"
				aria-label="Secciones"
				tabindex={0}
				class="flex flex-col gap-1"
				onkeydown={alTeclado}
			>
				{#each visibles as s (s.id)}
					<a
						id={`tab-${s.id}`}
						role="tab"
						aria-selected={seccion === s.id}
						aria-controls="panel-ajuste"
						href={urlSeccion(s.id)}
						class="flex min-h-[56px] items-center justify-between rounded-md border-l-[3px] px-3 py-2 text-body font-bold {seccion === s.id
							? 'border-brand bg-brand-soft text-ink-900'
							: 'border-transparent text-ink-700'} {s.peligro ? 'mt-4 text-red-700' : ''}"
					>
						{s.titulo}<Icono nombre="ChevronRight" />
					</a>
				{/each}
				{#if visibles.length === 0}
					<p class="px-3 py-2 text-body text-ink-600">Sin resultados para «{q}». <button type="button" class="font-bold underline" onclick={() => (q = '')}>Limpiar</button></p>
				{/if}
			</div>
		</nav>

		<!-- CC: sección activa 560px -->
		<div id="panel-ajuste" role="tabpanel" aria-label={seccion} class="w-full max-w-[560px] flex-1">
			<a href="/ajustes" class="mb-2 inline-block font-bold underline lg:hidden"><Icono nombre="ArrowLeft" /> Ajustes</a>
			<div class="flex flex-col gap-4">
				{#if seccion === 'perfil'}
					<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Perfil">
						<h2 class="font-display text-lg font-bold text-ink-900">Perfil</h2>
						<div class="mt-3"><EditarPerfil /></div>
					</section>
					<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Mis datos">
						<h2 class="font-display text-lg font-bold text-ink-900">Mis datos del mapa</h2>
						<p class="mt-1 text-body text-ink-600">Tus pares clave–valor visibles en el mapa.</p>
						<div class="mt-2">
							<Button variant="secondary" onclick={() => { datosAbiertos = true; previos.load(); }}>Editar mis datos</Button>
						</div>
						{#if previos.data && previos.data.filter((a) => a.visible).length > 0}
							<h3 class="mt-4 font-display text-base font-bold text-ink-900">Cómo se ve</h3>
							<div class="mt-2"><ListaAtributos atributos={previos.data.filter((a) => a.visible)} etiqueta="Vista previa de tus datos" /></div>
						{/if}
					</section>
					<MisDatos open={datosAbiertos} onclose={() => (datosAbiertos = false)} onguardado={() => (datosAbiertos = false)} />
				{:else if seccion === 'seguridad'}
					<SeguridadResumen />
				{:else if seccion === 'privacidad'}
					<PrivacidadAjustes />
				{:else if seccion === 'avisos'}
					<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Avisos">
						<h2 class="font-display text-lg font-bold text-ink-900">Avisos</h2>
						<p class="mt-1 text-body text-ink-600">Elegí qué avisos recibir en la sección Privacidad.</p>
						<div class="mt-2"><a class="font-bold underline" href="/notificaciones">Ver mis avisos</a></div>
					</section>
				{:else if seccion === 'bloqueados'}
					<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Bloqueados">
						<h2 class="font-display text-lg font-bold text-ink-900">Bloqueados y silenciados</h2>
						<p class="mt-1 text-body text-ink-600">Gestioná tu lista de bloqueos y silencios.</p>
						<div class="mt-2"><a class="font-bold underline" href="/bloqueados">Abrir bloqueados</a></div>
					</section>
				{:else if seccion === 'apariencia'}
					<AparienciaAjustes />
				{:else if seccion === 'datos'}
					<ExportarDatos />
					<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Mi cuenta">
						<h2 class="font-display text-lg font-bold text-ink-900">Mi cuenta</h2>
						<p class="mt-1 text-body text-ink-600"><a class="font-bold underline" href="/cuenta">Mi cuenta</a> — clave, email, teléfono y verificación en <a class="font-bold underline" href="/verify">/verify</a>.</p>
					</section>
				{:else}
					<section class="rounded-md border border-red-700 bg-paper-raised p-5" aria-label="Zona peligrosa">
						<h2 class="font-display text-lg font-bold text-red-700">Zona peligrosa</h2>
						<ul class="mt-2 flex flex-col gap-2 text-body">
							<li><a class="font-bold underline" href="/sesiones">Cerrar todas las sesiones</a> — pide confirmación.</li>
							<li><a class="font-bold underline" href="/cuenta">Dar de baja mi cuenta</a> — explica los 30 días, pide clave y «BAJA».</li>
						</ul>
					</section>
				{/if}
			</div>
		</div>

		<!-- CD: ayuda 280px, oculta bajo 1280 -->
		<aside class="hidden w-[280px] shrink-0 rounded-md border border-ink-300 bg-paper-raised p-5 min-[1280px]:block" aria-label="Ayuda">
			<h2 class="font-display text-base font-bold text-ink-900">{ayuda.titulo}</h2>
			<p class="mt-1 text-body text-ink-600">{ayuda.texto}</p>
			<a class="mt-2 inline-block font-bold underline" href={ayuda.enlace}>{ayuda.enlaceTexto}</a>
		</aside>
	</div>

	<!-- BI · BC · BD -->
	<footer class="mt-6 flex items-center justify-between text-caption text-ink-600">
		<span>v{APP_VERSION}</span>
		<span aria-hidden="true"></span>
		<nav aria-label="Legales" class="flex gap-3">
			<a class="underline" href="/terminos">Términos</a>
			<a class="underline" href="/privacidad">Privacidad</a>
			<a class="underline" href="/normas">Ayuda</a>
		</nav>
	</footer>
</div>
