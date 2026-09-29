<script lang="ts">
	/**
	 * @component GrupoPage
	 * @description Página pública del grupo: reusa la vista de perfil
	 *              (nombre visible, foto, bio, atributos visibles y parcela).
	 *              404 honesto si no existe o fue dado de baja.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { worldApi } from '$lib/features/world/api';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { urlSegura } from '$lib/utils/format';

	let slug = $derived(page.params.slug ?? '');
	let grupo = $state<Awaited<ReturnType<typeof worldApi.grupoDe>> | null>(null);
	let cargando = $state(true);
	let noExiste = $state(false);
	let falloRed = $state(false);
	let foto = $derived(urlSegura(grupo?.foto_url ?? null));

	async function cargar() {
		cargando = true;
		noExiste = false;
		falloRed = false;
		try {
			grupo = await worldApi.grupoDe(slug);
		} catch (e) {
			grupo = null;
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 404)
				noExiste = true;
			else falloRed = true;
		} finally {
			cargando = false;
		}
	}

	onMount(() => void cargar());
</script>

<svelte:head><title>Grupo {slug} — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<button type="button" class="cursor-pointer text-caption font-bold underline hover:text-brand" onclick={() => goto('/mapa')}>
		← Volver al mapa
	</button>
	{#if cargando}
		<div class="mt-3 flex flex-col gap-3" aria-busy="true">
			<Skeleton variant="rect" height="120px" />
		</div>
	{:else if falloRed}
		<div class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-8 text-center">
			<p class="font-display text-lg font-bold text-ink-900">No se pudo cargar el grupo</p>
			<div class="mt-4 flex justify-center"><Button variant="brand" onclick={() => cargar()}>Reintentar</Button></div>
		</div>
	{:else if noExiste || !grupo}
		<div class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-8 text-center">
			<p class="font-display text-lg font-bold text-ink-900">Acá no hay ningún grupo</p>
			<div class="mt-4 flex justify-center"><Button variant="brand" onclick={() => goto('/mapa')}>Recorrer el mapa</Button></div>
		</div>
	{:else}
		<section class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-5" aria-label={`Grupo ${grupo.nombre}`}>
			<div class="flex items-center gap-3">
				{#if foto}
					<img src={foto} alt={`Foto de ${grupo.nombre}`} class="h-14 w-14 shrink-0 rounded-full border border-ink-300 object-cover" />
				{:else}
					<span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand font-display text-2xl font-black text-white" aria-hidden="true">
						{grupo.nombre.trim().charAt(0).toUpperCase()}
					</span>
				{/if}
				<div class="min-w-0">
					<h1 class="truncate font-display text-2xl font-black text-ink-900">{grupo.nombre}</h1>
					<p class="text-caption text-ink-600">/{grupo.slug}</p>
				</div>
			</div>
			{#if grupo.bio?.trim()}
				<p class="mt-2 text-body text-ink-800">{grupo.bio}</p>
			{/if}
			{#if grupo.atributos.length > 0}
				<ul class="mt-3 flex flex-wrap gap-2" aria-label="Datos visibles">
					{#each grupo.atributos as a (a.clave)}
						<li class="rounded-full border border-ink-300 bg-paper px-2 py-1 text-caption text-ink-700">{a.clave}: {a.valor}</li>
					{/each}
				</ul>
			{/if}
		</section>
	{/if}
</main>
