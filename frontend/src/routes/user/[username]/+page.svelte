<script lang="ts">
	/**
	 * @component UserCasaPage
	 * @description Casa de un user desde el perfil público único: foto,
	 *              username, bio, atributos visibles y postas del autor.
	 *              404 honesto si no existe o está borrado.
	 */
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { goto } from '$app/navigation';
	import { worldApi, type PerfilPublico } from '$lib/features/world/api';
	import type { Posta } from '$lib/domain/posta';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import { urlSegura } from '$lib/utils/format';
	import EmpresaBadge from '$lib/features/world/EmpresaBadge.svelte';
	import VerificadoBadge from '$lib/features/world/VerificadoBadge.svelte';
	import EditarPerfil from '$lib/features/world/EditarPerfil.svelte';
	import { session } from '$lib/stores/session.svelte';

	let username = $derived(page.params.username ?? '');
	let perfil = $state<PerfilPublico | null>(null);
	let cargando = $state(true);
	let noExiste = $state(false);
	let falloRed = $state(false);
	let postas: Posta[] = $state([]);
	let cargandoPostas = $state(true);
	let inicial = $derived(username.trim().charAt(0).toUpperCase() || '?');
	let fotoCasa = $derived(urlSegura(perfil?.foto_url ?? null));
	let bioCasa = $derived(perfil?.bio?.trim() ? perfil.bio.trim() : null);

	// Propósito: un solo perfilPublicoDe trae foto, bio y visibles; decide
	// 404 (no existe/borrado) vs reintento (red). Si falla, nada se muestra.
	async function cargarPerfil() {
		cargando = true;
		noExiste = false;
		falloRed = false;
		try {
			perfil = await worldApi.perfilDe(username);
		} catch (e) {
			perfil = null;
			if (e instanceof Error && 'status' in e && (e as { status: number }).status === 404)
				noExiste = true;
			else falloRed = true;
		} finally {
			cargando = false;
		}
	}

	// Propósito: trae hasta 100 del feed global y filtra por autor (el
	// backend no pagina por autor). Si falla, la casa igual se muestra.
	async function cargarPostas() {
		cargandoPostas = true;
		try {
			const primero = await worldApi.feed(50, 0);
			let todas = primero;
			if (primero.length === 50) {
				const segundo = await worldApi.feed(50, 50);
				todas = [...primero, ...segundo];
			}
			postas = todas.filter(
				(p) => p.author_username.toLowerCase() === username.toLowerCase()
			);
		} catch {
			postas = [];
		} finally {
			cargandoPostas = false;
		}
	}

	onMount(() => {
		void cargarPerfil().then(() => {
			if (perfil) void cargarPostas();
			else cargandoPostas = false;
		});
	});
</script>

<svelte:head><title>Casa de {username} — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<button
		type="button"
		class="cursor-pointer text-caption font-bold underline hover:text-brand"
		onclick={() => goto('/mapa')}
	>
		← Volver al mapa
	</button>

	{#if cargando}
		<div class="mt-3 flex flex-col gap-3" aria-busy="true">
			<Skeleton variant="rect" height="120px" />
			<Skeleton variant="text" width="40%" />
		</div>
	{:else if falloRed}
		<div class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-8 text-center">
			<p class="font-display text-lg font-bold text-ink-900">No se pudo cargar el perfil</p>
			<p class="mx-auto mt-1 max-w-sm text-body text-ink-600">
				Revisá tu conexión y probá de nuevo.
			</p>
			<div class="mt-4 flex justify-center">
				<Button variant="brand" onclick={() => cargarPerfil()}>Reintentar</Button>
			</div>
		</div>
	{:else if noExiste || !perfil}
		<div class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-8 text-center">
			<p class="font-display text-lg font-bold text-ink-900">Acá no hay ninguna casa</p>
			<p class="mx-auto mt-1 max-w-sm text-body text-ink-600">
				Nadie publica con ese nombre en la ciudad. Revisá cómo está escrito o recorré el
				mapa para conocer a la gente.
			</p>
			<div class="mt-4 flex justify-center">
				<Button variant="brand" onclick={() => goto('/mapa')}>Recorrer el mapa</Button>
			</div>
		</div>
	{:else}
		<section class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-5" aria-label={`Casa de ${perfil.username}`}>
			<div class="flex items-center gap-3">
				{#if fotoCasa}
					<img
						src={fotoCasa}
						alt={`Foto de ${perfil.username}`}
						class="h-14 w-14 shrink-0 rounded-full border border-ink-300 object-cover"
					/>
				{:else}
					<span
						class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-brand font-display text-2xl font-black text-white"
						aria-hidden="true"
					>
						{inicial}
					</span>
				{/if}
				<div class="min-w-0">
					<h1 class="flex items-center gap-1.5 truncate font-display text-2xl font-black text-ink-900">
						{perfil.username}
						<EmpresaBadge tipo={perfil.tipo_cuenta} />
						<VerificadoBadge mostrar={Boolean(perfil.email_verificado || perfil.telefono_verificado)} />
					</h1>
				</div>
			</div>
			{#if bioCasa}
				<p class="mt-2 text-body text-ink-800">{bioCasa}</p>
			{/if}
			{#if perfil.atributos.length > 0}
				<ul class="mt-3 flex flex-wrap gap-2" aria-label="Datos visibles">
					{#each perfil.atributos as a (a.clave)}
						<li class="rounded-full border border-ink-300 bg-paper px-2 py-1 text-caption text-ink-700">
							{a.clave}: {a.valor}
						</li>
					{/each}
				</ul>
			{/if}
			{#if postas.length > 0}
				<p class="mt-3 text-body text-ink-700">
					Para hablarle, abrí una de sus postas y escribile en el chat de ahí.
				</p>
			{:else if !cargandoPostas}
				<p class="mt-3 text-body text-ink-700">
					Todavía no publicó postas: cuando publique una, vas a poder escribirle en su chat.
				</p>
			{/if}
		</section>

		<h2 id="postas" class="mt-5 mb-2 font-display text-lg font-bold text-ink-900">
			Postas de {perfil.username}
		</h2>
		{#if cargandoPostas}
			<div class="flex flex-col gap-3" aria-busy="true">
				<Skeleton variant="rect" height="120px" />
				<Skeleton variant="rect" height="120px" />
			</div>
		{:else if postas.length === 0}
			<p class="rounded-md border border-dashed border-ink-300 bg-paper-raised p-6 text-center text-body text-ink-600">
				{perfil.username} todavía no publicó nada.
			</p>
		{:else}
			<div class="flex flex-col gap-3">
				{#each postas as p (p.id)}
					<FeedCard posta={p} />
				{/each}
			</div>
		{/if}
		{#if perfil && session.autenticado && session.username.toLowerCase() === perfil.username.toLowerCase()}
			<div class="mt-5">
				<EditarPerfil />
			</div>
		{/if}
	{/if}
</main>
