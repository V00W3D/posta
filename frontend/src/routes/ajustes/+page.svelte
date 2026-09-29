<script lang="ts">
	/**
	 * @component AjustesPage
	 * @description Pantalla única de ajustes (PERF-05): compone EditarPerfil +
	 *              MisDatos en Perfil, y enlaza Seguridad (/verify, /sesiones,
	 *              /cuenta), Privacidad (/bloqueados), Avisos (/notificaciones)
	 *              y Datos (/cuenta baja). Sin duplicar formularios.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { browser } from '$app/environment';
	import { session } from '$lib/stores/session.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import EditarPerfil from '$lib/features/world/EditarPerfil.svelte';
	import MisDatos from '$lib/features/world/MisDatos.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import { AJUSTES_SECCIONES, moverSeccion, redirectLogin, type AjusteSeccionId } from '$lib/features/ajustes/secciones';

	let activa: AjusteSeccionId = $state('perfil');
	let datosAbiertos = $state(false);
	let sucio = $state(false);

	const indice = $derived(AJUSTES_SECCIONES.findIndex((s) => s.id === activa));

	function ir(id: AjusteSeccionId) {
		activa = id;
		if (browser) location.hash = id;
	}

	// Propósito: teclado entre secciones (←/→ e Inicio/Fin) sin salir del tablist.
	// Si falla, el foco queda donde estaba y el click sigue andando.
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

	// Propósito: avisa al salir con cambios sin guardar (beforeunload + links internos).
	async function confirmarSalida(): Promise<boolean> {
		if (!sucio) return true;
		try {
			return await confirmDialog.request({
				title: 'Cambios sin guardar',
				message: 'Tenés cambios sin guardar. ¿Salís igual?',
				okLabel: 'Salir igual',
				danger: true
			});
		} catch {
			return false;
		}
	}

	function antesDeSalir(e: BeforeUnloadEvent) {
		if (sucio) e.preventDefault();
	}

	onMount(() => {
		const r = redirectLogin(session.listo, session.autenticado);
		if (r) {
			void goto(r);
			return;
		}
		const h = location.hash.replace('#', '') as AjusteSeccionId;
		if (AJUSTES_SECCIONES.some((s) => s.id === h)) activa = h;
		window.addEventListener('beforeunload', antesDeSalir);
		// Marca sucio cuando se abre el editor de datos sin guardar.
		const marco = setInterval(() => {
			sucio = datosAbiertos;
		}, 500);
		return () => {
			window.removeEventListener('beforeunload', antesDeSalir);
			clearInterval(marco);
		};
	});
</script>

<svelte:head><title>Ajustes — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-2xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">Ajustes</h1>

	<nav aria-label="Secciones de ajustes">
		<div role="tablist" aria-label="Secciones" class="mt-3 flex flex-wrap gap-2" onkeydown={alTeclado}>
			{#each AJUSTES_SECCIONES as s, i (s.id)}
				<button
					id={`tab-${s.id}`}
					role="tab"
					aria-selected={activa === s.id}
					aria-controls={`panel-${s.id}`}
					tabindex={activa === s.id ? 0 : -1}
					class="rounded-full border px-3 py-1.5 text-body font-bold {activa === s.id
						? 'border-brand bg-brand text-white'
						: 'border-ink-300 bg-paper-raised text-ink-700'}"
					onclick={() => ir(s.id)}
				>
					{s.titulo}
				</button>
			{/each}
		</div>
	</nav>

	{#if activa === 'perfil'}
		<div id="panel-perfil" role="tabpanel" aria-labelledby="tab-perfil" class="mt-4 flex flex-col gap-4">
			<EditarPerfil />
			<section class="rounded-md border border-ink-300 bg-paper-raised p-5" aria-label="Mis datos">
				<h2 class="font-display text-lg font-bold text-ink-900">Mis datos del mapa</h2>
				<p class="mt-1 text-body text-ink-600">Tus pares clave–valor visibles en el mapa.</p>
				<div class="mt-2">
					<Button variant="secondary" onclick={() => (datosAbiertos = true)}>Editar mis datos</Button>
				</div>
			</section>
			<MisDatos open={datosAbiertos} onclose={() => (datosAbiertos = false)} onguardado={() => (sucio = false)} />
		</div>
	{:else if activa === 'seguridad'}
		<div id="panel-seguridad" role="tabpanel" aria-labelledby="tab-seguridad" class="mt-4 flex flex-col gap-4">
			<section class="rounded-md border border-ink-300 bg-paper-raised p-5">
				<h2 class="font-display text-lg font-bold text-ink-900">Seguridad</h2>
				<ul class="mt-2 flex flex-col gap-2 text-body">
					<li><a class="font-bold underline" href="/verify">Verificar email y teléfono</a> — códigos de 6 dígitos.</li>
					<li><a class="font-bold underline" href="/sesiones">Sesiones abiertas</a> — cerrá las que no reconozcas.</li>
					<li>
						<a class="font-bold underline" href="/cuenta">Cambiar clave, email y teléfono</a> — formularios de
						la cuenta, sin duplicar acá.
					</li>
				</ul>
			</section>
		</div>
	{:else if activa === 'privacidad'}
		<div id="panel-privacidad" role="tabpanel" aria-labelledby="tab-privacidad" class="mt-4 flex flex-col gap-4">
			<section class="rounded-md border border-ink-300 bg-paper-raised p-5">
				<h2 class="font-display text-lg font-bold text-ink-900">Privacidad</h2>
				<!-- PRIV-02 no existe: solo bloqueados/silenciados (SOC-02). -->
				<p class="mt-1 text-body text-ink-600">Bloqueados y silenciados de tu cuenta.</p>
				<div class="mt-2">
					<a class="font-bold underline" href="/bloqueados">Ver bloqueados y silenciados</a>
				</div>
			</section>
		</div>
	{:else if activa === 'avisos'}
		<div id="panel-avisos" role="tabpanel" aria-labelledby="tab-avisos" class="mt-4 flex flex-col gap-4">
			<section class="rounded-md border border-ink-300 bg-paper-raised p-5">
				<h2 class="font-display text-lg font-bold text-ink-900">Avisos</h2>
				<!-- SOC-06 no tiene preferencias: se muestra el estado actual, sin switches inventados. -->
				<p class="mt-1 text-body text-ink-600">
					No hay preferencias de avisos todavía; ves tus avisos tal cual llegan.
				</p>
				<div class="mt-2">
					<a class="font-bold underline" href="/notificaciones">Ver mis avisos</a>
				</div>
			</section>
		</div>
	{:else}
		<div id="panel-datos" role="tabpanel" aria-labelledby="tab-datos" class="mt-4 flex flex-col gap-4">
			<section class="rounded-md border border-ink-300 bg-paper-raised p-5">
				<h2 class="font-display text-lg font-bold text-ink-900">Datos</h2>
				<!-- PENDIENTE: descarga de mis datos (no existe endpoint). -->
				<p class="mt-1 text-body text-ink-600">
					La descarga de tus datos todavía no está disponible.
				</p>
				<p class="mt-1 text-body text-ink-600">
					Para dar de baja tu cuenta, usá la pantalla existente:
					<a class="font-bold underline" href="/cuenta">Mi cuenta → Dar de baja</a>.
				</p>
			</section>
		</div>
	{/if}
</main>
