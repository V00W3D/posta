<script lang="ts">
	/**
	 * @component CarpetaPage
	 * @description Muestra el PDF privado vía GET /admin/carpeta (solo admin).
	 * Sin sesión o sin rol el backend responde 401/403 y se muestra el aviso.
	 */
	import { onMount } from 'svelte';
	import { http } from '$lib/core/http';
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';

	let url: string | null = $state(null);
	let estado: 'cargando' | 'lista' | 'privada' | 'falta' | 'fallo' = $state('cargando');

	onMount(() => {
		let viva = true;
		let blobUrl: string | null = null;
		http
			.getBlob('/admin/carpeta')
			.then((blob) => {
				if (!viva) return;
				blobUrl = URL.createObjectURL(blob);
				url = blobUrl;
				estado = 'lista';
			})
			.catch((e: unknown) => {
				if (!viva) return;
				const status = (e as { status?: number }).status ?? 0;
				if (status === 401 || status === 403) estado = 'privada';
				else if (status === 404) estado = 'falta';
				else estado = 'fallo';
			});
		return () => {
			viva = false;
			if (blobUrl) URL.revokeObjectURL(blobUrl);
		};
	});
</script>

<svelte:head><title>Carpeta TFI — Posta</title></svelte:head>

{#if estado === 'lista' && url}
	<iframe title="Carpeta TFI" src={url} class="h-[calc(100dvh-var(--h-header))] w-full border-0"></iframe>
{:else}
	<section class="mx-auto flex max-w-xl flex-col items-center px-6 py-16 text-center">
		<IlustracionVacio name="postas" />
		<h1 class="font-display text-display-lg mt-4 font-bold text-ink-900">Carpeta del Trabajo Final</h1>
		{#if estado === 'cargando'}
			<p class="mt-3 text-body text-ink-600">Cargando el documento…</p>
		{:else if estado === 'privada'}
			<p class="mt-3 text-body text-ink-600">Este documento es solo para administradores. Iniciá sesión con una cuenta admin para verlo.</p>
			<a
				href="/login?redirect=/carpeta"
				class="mt-6 inline-flex min-h-[44px] items-center justify-center gap-2 bg-brand px-4 font-bold text-white shadow-sm transition-all hover:bg-brand-hover active:translate-y-[1px]"
			>
				Ir al login
			</a>
		{:else if estado === 'falta'}
			<p class="mt-3 text-body text-ink-600">Todavía no se generó el PDF en este servidor.</p>
		{:else}
			<p class="mt-3 text-body text-ink-600">No se pudo cargar el documento. Probá de nuevo.</p>
		{/if}
	</section>
{/if}
