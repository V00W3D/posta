<script lang="ts">
	/**
	 * @component AjustesShell
	 * @description Armazón UI-11 de /ajustes: cabecera (título, buscador, guardado),
	 * menú 220px, sección 560px en tarjetas, ayuda 280px y pie con versión.
	 */
	import { goto } from '$app/navigation';
	import { EditProfile as EditarPerfil } from '$lib/features/mundo';
	import { MyData } from '$lib/features/mundo';
	import { AttributeList } from '$lib/features/mundo';
	import { createResource } from '$lib/nucleo/async.svelte';
	import { worldApi } from '$lib/features/mundo';
	import PrivacidadAjustes from '$lib/features/ajustes/PrivacySettings.svelte';
	import AvisosAjustes from '$lib/features/ajustes/NotificationsSettings.svelte';
	import SeguridadResumen from '$lib/features/ajustes/SeguridadResumen.svelte';
	import TwoFactor from '$lib/features/ajustes/TwoFactor.svelte';
	import AparienciaAjustes from '$lib/features/ajustes/AparienciaAjustes.svelte';
	import ExportarDatos from '$lib/features/ajustes/ExportarDatos.svelte';
	import BlockList from '$lib/features/ajustes/BlockList.svelte';
	import AccountEditors from '$lib/features/ajustes/AccountEditors.svelte';
	import FichaCuenta from '$lib/features/ajustes/FichaCuenta.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import SettingsSection from '$lib/diseno/primitives/SettingsSection.svelte';
	import Icon from '$lib/diseno/primitives/Icon.svelte';
	import { session } from '$lib/stores.svelte';
	import {
		AJUSTES_SECCIONES,
		AYUDA_AJUSTES,
		APP_VERSION,
		filtrarSecciones,
		moverSeccion,
		urlSeccion,
		type AjusteSeccionId
	} from '$lib/features/ajustes/logic';

	// `indice`: esta es la pantalla de la lista. En móvil sólo se ve la lista;
	// en escritorio se sigue viendo el panel al lado (una sola pantalla, dos anchos).
	let { seccion, lista = false }: { seccion: AjusteSeccionId; lista?: boolean } = $props();

	let q = $state('');
	let datosAbiertos = $state(false);
	// Vista previa de lectura: usa el mismo AttributeList que el perfil (UI-13).
	const previos = createResource(worldApi.myAttributes);
	let previosData = $derived(previos.getData());

	const visibles = $derived(filtrarSecciones(q));
	const ayuda = $derived(AYUDA_AJUSTES[seccion]);
	// El atajo "Ver mi perfil" va al perfil real, no a /cuenta.
	const helpHref = $derived(
		seccion === 'perfil' && session.getUsername() ? `/persona/${session.getUsername()}` : ayuda.enlace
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


</script>

<svelte:head><title>Ajustes — Posta</title></svelte:head>

<div class="mx-auto w-full max-w-6xl px-3 py-4">
	<!-- AI · AC · AD -->
	<div data-cabecera-contenido class="flex flex-wrap items-center gap-3">
		<h1 class="font-display text-xl font-bold text-ink-900">Ajustes</h1>
		<div class="mx-auto w-full max-w-sm sm:w-auto sm:flex-1">
			<label class="sr-only" for="buscar-ajuste">Buscar un ajuste</label>
			<input
				id="buscar-ajuste"
				type="search"
				placeholder="Buscar un ajuste…"
				bind:value={q}
				class="round-md w-full border border-ink-300 bg-paper-raised px-3 py-2 text-body"
			/>
		</div>

	</div>

	<div class="mt-4 flex flex-col items-start gap-6 lg:flex-row">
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
						class="round-md flex min-h-[56px] items-center justify-between border-l-[3px] px-3 py-2 text-body font-bold {seccion === s.id
							? lista
								? 'border-transparent text-ink-900 lg:border-brand lg:bg-brand-soft'
								: 'border-brand bg-brand-soft text-ink-900'
							: 'border-transparent text-ink-700'} {s.peligro ? 'mt-4 text-danger' : ''}"
					>
						{s.titulo}<Icon name="ChevronRight" />
					</a>
				{/each}
				{#if visibles.length === 0}
					<p class="px-3 py-2 text-body text-ink-600">Sin resultados para «{q}». <button type="button" class="inline-flex min-h-[24px] items-center font-bold underline" onclick={() => (q = '')}>Limpiar</button></p>
				{/if}
			</div>
		</nav>

		<!-- CC: sección activa 560px -->
		<div
			id="panel-ajuste"
			role="tabpanel"
			aria-label={seccion}
			class="w-full max-w-reading flex-1 {lista ? 'hidden lg:block' : ''}"
		>
			{#if !lista}<a href="/ajustes" class="mb-3 inline-flex min-h-11 items-center gap-1 font-bold underline lg:hidden"><Icon name="ArrowLeft" /> Volver a ajustes</a>{/if}
			<div class="flex flex-col gap-4">
				{#if seccion === 'perfil'}
					<FichaCuenta />
					<SettingsSection titulo="Foto y presentación">
						<div class="mt-3"><EditarPerfil /></div>
					</SettingsSection>
					<SettingsSection titulo="Mis datos">
						<p class="mt-1 text-body text-ink-600">Datos extra que se ven en tu perfil, como tu oficio o tu zona.</p>
						<div class="mt-2">
							<Button variant="secondary" onclick={() => { datosAbiertos = true; previos.load(); }}>Editar mis datos</Button>
						</div>
						{#if previosData && previosData.filter((a) => a.visible).length > 0}
							<h3 class="mt-4 font-display text-base font-bold text-ink-900">Cómo se ve</h3>
							<div class="mt-2"><AttributeList attributes={previosData.filter((a) => a.visible)} label="Vista previa de tus datos" /></div>
						{/if}
					</SettingsSection>
					<MyData open={datosAbiertos} onclose={() => (datosAbiertos = false)} onguardado={() => (datosAbiertos = false)} />
				{:else if seccion === 'seguridad'}
					<SeguridadResumen />
					<TwoFactor />
				{:else if seccion === 'privacidad'}
					<PrivacidadAjustes />
				{:else if seccion === 'avisos'}
					<AvisosAjustes />
				{:else if seccion === 'bloqueados'}
					<SettingsSection titulo="Bloqueados y silenciados">
						<BlockList />
					</SettingsSection>
				{:else if seccion === 'apariencia'}
					<AparienciaAjustes />
				{:else if seccion === 'datos'}
					<ExportarDatos />
					<AccountEditors />
				{:else}
					<SettingsSection titulo="Zona de peligro" danger>
						<ul class="mt-2 flex flex-col gap-2 text-body">
							<li><a class="font-bold text-danger underline" href="/ajustes/seguridad">Cerrar las otras sesiones</a></li>
							<li><a class="font-bold text-danger underline" href="/ajustes/datos">Dar de baja mi cuenta</a> — se puede recuperar dentro de 30 días.</li>
						</ul>
					</SettingsSection>
				{/if}
			</div>
		</div>

		<!-- CD: ayuda 280px, oculta bajo 1280 -->
		<aside class="round-lg hidden w-[280px] shrink-0 border border-ink-300 bg-paper-raised p-4 min-[1280px]:block" aria-label="Ayuda">
			<h2 class="flex items-center gap-2 font-display text-base font-bold text-ink-900"><Icon name="Info" /> {ayuda.titulo}</h2>
			<p class="mt-1 text-body text-ink-600">{ayuda.texto}</p>
			<a class="round-md mt-3 inline-flex min-h-[44px] items-center justify-center gap-2 bg-brand px-4 font-bold text-white shadow-sm hover:bg-brand-hover" href={helpHref}>{ayuda.enlaceTexto}</a>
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
