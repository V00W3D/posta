<script lang="ts">
	/**
	 * @component AjustesShell
	 * @description Armazón UI-11 de /ajustes: cabecera (título, buscador, guardado),
	 * menú 220px, sección 560px en tarjetas, ayuda 280px y pie con versión.
	 */
	import { goto } from '$app/navigation';
	import { browser } from '$app/environment';
	import { EditProfile as EditarPerfil } from '$lib/features/world';
	import { MyData } from '$lib/features/world';
	import { AttributeList } from '$lib/features/world';
	import { createResource } from '$lib/core/async.svelte';
	import { worldApi } from '$lib/features/world';
	import PrivacidadAjustes from '$lib/features/settings/PrivacySettings.svelte';
	import AvisosAjustes from '$lib/features/settings/NotificationsSettings.svelte';
	import SeguridadResumen from '$lib/features/settings/SeguridadResumen.svelte';
	import AparienciaAjustes from '$lib/features/settings/AparienciaAjustes.svelte';
	import ExportarDatos from '$lib/features/settings/ExportarDatos.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { session } from '$lib/stores/session.svelte';
	import {
		AJUSTES_SECCIONES,
		AYUDA_AJUSTES,
		APP_VERSION,
		filtrarSecciones,
		moverSeccion,
		urlSeccion,
		type AjusteSeccionId
	} from '$lib/features/settings/secciones';

	let { seccion }: { seccion: AjusteSeccionId } = $props();

	let q = $state('');
	let datosAbiertos = $state(false);
	let sucio = $derived(datosAbiertos);
	// Vista previa de lectura: usa el mismo AttributeList que el perfil (UI-13).
	const previos = createResource(worldApi.myAttributes);
	let previosData = $derived(previos.getData());

	const visibles = $derived(filtrarSecciones(q));
	const ayuda = $derived(AYUDA_AJUSTES[seccion]);
	// El atajo "Ver mi perfil" va al perfil real, no a /cuenta.
	const helpHref = $derived(
		seccion === 'perfil' && session.getUsername() ? `/user/${session.getUsername()}` : ayuda.enlace
	);
	const indice = $derived(AJUSTES_SECCIONES.findIndex((s) => s.id === seccion));

	const ir = (id: AjusteSeccionId) => {
		void goto(urlSeccion(id));
	}

	// Propósito: teclado entre secciones (←/→ e Inicio/Fin) sin salir del tablist.
	const alTeclado = (e: KeyboardEvent) => {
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

	const descartar = () => {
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
				class="w-full border border-ink-300 bg-paper-raised px-3 py-2 text-body"
			/>
		</div>
		<div class="flex items-center gap-2 text-body" role="status" aria-live="polite">
			{#if sucio}
				<span class="font-bold text-amber-700">Cambios sin guardar</span>
				<Button variant="secondary" onclick={descartar}>Descartar</Button>
				<a href="/cuenta" class=" bg-brand px-3 py-2 font-bold text-white">Guardar</a>
			{:else}
				<span class="font-bold text-green-700"><Icon name="Check" /> Guardado</span>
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
						class="flex min-h-[56px] items-center justify-between border-l-[3px] px-3 py-2 text-body font-bold {seccion === s.id
							? 'border-brand bg-brand-soft text-ink-900'
							: 'border-transparent text-ink-700'} {s.peligro ? 'mt-4 text-red-700' : ''}"
					>
						{s.titulo}<Icon name="ChevronRight" />
					</a>
				{/each}
				{#if visibles.length === 0}
					<p class="px-3 py-2 text-body text-ink-600">Sin resultados para «{q}». <button type="button" class="font-bold underline" onclick={() => (q = '')}>Limpiar</button></p>
				{/if}
			</div>
		</nav>

		<!-- CC: sección activa 560px -->
		<div id="panel-ajuste" role="tabpanel" aria-label={seccion} class="w-full max-w-reading flex-1">
			<a href="/ajustes" class="mb-2 inline-block font-bold underline lg:hidden"><Icon name="ArrowLeft" /> Ajustes</a>
			<div class="flex flex-col gap-4">
				{#if seccion === 'perfil'}
					<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Perfil">
						<h2 class="font-display text-lg font-bold text-ink-900">Perfil</h2>
						<div class="mt-3"><EditarPerfil /></div>
					</section>
					<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Mis datos">
						<h2 class="font-display text-lg font-bold text-ink-900">Mis datos del perfil</h2>
						<p class="mt-1 text-body text-ink-600">Datos extra que se ven en tu perfil, como tu oficio o tu barrio.</p>
						<div class="mt-2">
							<Button variant="secondary" onclick={() => { datosAbiertos = true; previos.load(); }}>Editar mis datos</Button>
						</div>
						{#if previosData && previosData.filter((a) => a.visible).length > 0}
							<h3 class="mt-4 font-display text-base font-bold text-ink-900">Cómo se ve</h3>
							<div class="mt-2"><AttributeList attributes={previosData.filter((a) => a.visible)} label="Vista previa de tus datos" /></div>
						{/if}
					</section>
					<MyData open={datosAbiertos} onclose={() => (datosAbiertos = false)} onguardado={() => (datosAbiertos = false)} />
				{:else if seccion === 'seguridad'}
					<SeguridadResumen />
				{:else if seccion === 'privacidad'}
					<PrivacidadAjustes />
				{:else if seccion === 'avisos'}
					<AvisosAjustes />
				{:else if seccion === 'bloqueados'}
					<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Bloqueados">
						<h2 class="font-display text-lg font-bold text-ink-900">Bloqueados y silenciados</h2>
						<p class="mt-1 text-body text-ink-600">Gestioná tu lista de bloqueos y silencios.</p>
						<div class="mt-2"><a class="font-bold underline" href="/bloqueados">Abrir bloqueados</a></div>
					</section>
				{:else if seccion === 'apariencia'}
					<AparienciaAjustes />
				{:else if seccion === 'datos'}
					<ExportarDatos />
					<section class=" border border-ink-300 bg-paper-raised p-4" aria-label="Mi cuenta">
						<h2 class="font-display text-lg font-bold text-ink-900">Mi cuenta</h2>
						<p class="mt-1 text-body text-ink-600">Contraseña, email, teléfono y verificación, todo junto en <a class="font-bold underline" href="/cuenta">Mi cuenta</a>.</p>
					</section>
				{:else}
					<section class=" border border-red-700 bg-paper-raised p-4" aria-label="Zona de peligro">
						<h2 class="font-display text-lg font-bold text-red-700">Zona de peligro</h2>
						<ul class="mt-2 flex flex-col gap-2 text-body">
							<li><a class="font-bold underline" href="/sesiones">Cerrar todas las sesiones</a> — pide confirmación.</li>
							<li><a class="font-bold underline" href="/cuenta">Dar de baja mi cuenta</a> — te explica los 30 días y te pide tu contraseña y «BAJA».</li>
						</ul>
					</section>
				{/if}
			</div>
		</div>

		<!-- CD: ayuda 280px, oculta bajo 1280 -->
		<aside class="hidden w-[280px] shrink-0 border border-ink-300 bg-paper-raised p-4 min-[1280px]:block" aria-label="Ayuda">
			<h2 class="font-display text-base font-bold text-ink-900">{ayuda.titulo}</h2>
			<p class="mt-1 text-body text-ink-600">{ayuda.texto}</p>
			<a class="mt-2 inline-block font-bold underline" href={helpHref}>{ayuda.enlaceTexto}</a>
		</aside>
	</div>

	<!-- BI · BC · BD -->
	<footer class="mt-6 flex items-center justify-between text-caption text-ink-600">
		<span>v{APP_VERSION}</span>
		<span aria-hidden="true"></span>
		<nav aria-label="Legales" class="flex gap-3">
			<a class="underline" href="/terminos.pdf">Términos</a>
			<a class="underline" href="/privacidad.pdf">Privacidad</a>
			<a class="underline" href="/normas.pdf">Ayuda</a>
		</nav>
	</footer>
</div>
