<script lang="ts">
	/**
	 * @component Page
	 * @description Puerta del panel admin: sin sesión pide entrar, sin rol
	 *   muestra 404 (no revela el panel), y solo el admin importa el panel
	 *   diferido — un no-admin nunca recibe ese bundle.
	 */
	import type { Component } from 'svelte';
	import { session } from '$lib/stores/session.svelte';
	import { coverDate } from '$lib/utils/format';
	import Masthead from '$lib/features/posts/Masthead.svelte';
	import { TEXT_NOT_FOUND } from '$lib/features/errores/clasificar';
	import { debeCargarPanel } from './logica';

	const fecha = coverDate();
	let Panel = $state<Component | null>(null);

	// Propósito: trae el panel solo para el admin (carga diferida del criterio).
	// Reactivo (no solo al montar): en una recarga directa la sesión se valida
	// después del primer render y hay que importar cuando llegue el rol.
	$effect(() => {
		if (debeCargarPanel(session.isAuthenticated(), session.getRole()) && !Panel) {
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
		{#if !session.isReady()}
			<div class="flex flex-col gap-2" aria-busy="true" aria-label="Cargando">
				<div class="h-12 animate-pulse bg-ink-100" aria-hidden="true"></div>
				<div class="h-12 animate-pulse bg-ink-100" aria-hidden="true"></div>
			</div>
		{:else if !session.isAuthenticated()}
			<div class="mt-6 flex flex-col gap-3 border border-ink-200 bg-paper-raised px-4 py-6">
				<p class="text-body text-ink-700">Entrá con una cuenta de administración para ver esta página.</p>
				<a href="/login?redirect=/admin" class="text-caption underline hover:text-brand">Ir a Entrar</a>
			</div>
		{:else if session.getRole() !== 'admin'}
			<div class="mt-6 flex flex-col gap-3 border border-ink-200 bg-paper-raised px-4 py-6">
				<h1 class="font-display text-2xl font-semibold text-ink-900">{TEXT_NOT_FOUND.titular}</h1>
				<p class="text-body text-ink-700">{TEXT_NOT_FOUND.texto}</p>
				<a href="/feed" class="text-caption underline hover:text-brand">Ir al feed</a>
			</div>
		{:else}
			<div class="flex flex-col gap-2" aria-busy="true" aria-label="Cargando">
				<div class="h-12 animate-pulse bg-ink-100" aria-hidden="true"></div>
				<div class="h-12 animate-pulse bg-ink-100" aria-hidden="true"></div>
			</div>
		{/if}
	</main>
{/if}
