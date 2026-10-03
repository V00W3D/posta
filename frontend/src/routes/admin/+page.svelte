<script lang="ts">
	/**
	 * @component Page
	 * @description Puerta del panel admin: sin sesión pide entrar, sin rol
	 *   muestra 404 (no revela el panel), y solo el admin importa el panel
	 *   diferido — un no-admin nunca recibe ese bundle.
	 */
	import type { Component } from 'svelte';
	import { session } from '$lib/stores/session.svelte';
	import { fechaPortada } from '$lib/utils/format';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import { debeCargarPanel } from './logica';

	const fecha = fechaPortada();
	let Panel = $state<Component | null>(null);

	// Propósito: trae el panel solo para el admin (carga diferida del criterio).
	// Reactivo (no solo al montar): en una recarga directa la sesión se valida
	// después del primer render y hay que importar cuando llegue el rol.
	$effect(() => {
		if (debeCargarPanel(session.getAutenticado(), session.getRol()) && !Panel) {
			void import('./panel.svelte').then((m) => {
				Panel = m.default;
			});
		}
	});
</script>

<svelte:head><title>Administración — Posta</title></svelte:head>

{#if Panel}
	<Panel />
{:else}
	<Masthead {fecha} />
	<main class="mx-auto max-w-5xl px-4 py-8">
		{#if !session.getListo()}
			<div class="flex flex-col gap-2" aria-busy="true" aria-label="Cargando">
				<div class="h-12 animate-pulse bg-ink-100" aria-hidden="true"></div>
				<div class="h-12 animate-pulse bg-ink-100" aria-hidden="true"></div>
			</div>
		{:else if !session.getAutenticado()}
			<div class="mt-6 flex flex-col gap-3 border border-ink-200 bg-paper-raised px-5 py-6">
				<p class="text-body text-ink-700">Entrá con una cuenta de administración para ver esta página.</p>
				<a href="/login?redirect=/admin" class="text-caption underline hover:text-brand">Ir a Entrar</a>
			</div>
		{:else if session.getRol() !== 'admin'}
			<div class="mt-6 flex flex-col gap-3 border border-ink-200 bg-paper-raised px-5 py-6">
				<h1 class="font-display text-2xl font-semibold text-ink-900">Esta página no existe</h1>
				<p class="text-body text-ink-700">Puede que la hayan borrado o que ya no puedas verla.</p>
				<a href="/mapa" class="text-caption underline hover:text-brand">Volver al mundo</a>
			</div>
		{:else}
			<div class="flex flex-col gap-2" aria-busy="true" aria-label="Cargando">
				<div class="h-12 animate-pulse bg-ink-100" aria-hidden="true"></div>
				<div class="h-12 animate-pulse bg-ink-100" aria-hidden="true"></div>
			</div>
		{/if}
	</main>
{/if}
