<script lang="ts">
	/**
	 * @component BloqueadosPage
	 * @description Listas propias de bloqueados y silenciados con deshacer y toast.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { worldApi } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';

	let bloqueados: Array<{ username: string }> = $state([]);
	let silenciados: Array<{ username: string }> = $state([]);
	let cargando = $state(true);
	let fallo = $state(false);

	// Propósito: trae ambas listas con sesión; sin sesión redirige a login.
	// Si falla la red, muestra reintento.
	async function cargar() {
		if (!session.autenticado && !session.cargando) {
			await goto('/login?redirect=/bloqueados');
			return;
		}
		cargando = true;
		fallo = false;
		try {
			const [b, s] = await Promise.all([worldApi.misBloqueados(), worldApi.misSilenciados()]);
			bloqueados = b;
			silenciados = s;
		} catch {
			fallo = true;
		} finally {
			cargando = false;
		}
	}

	async function deshacerBloqueo(username: string) {
		await worldApi.desbloquearA(username);
		bloqueados = bloqueados.filter((x) => x.username.toLowerCase() !== username.toLowerCase());
		toast.show('success', `Desbloqueaste a @${username}`);
	}

	async function deshacerSilencio(username: string) {
		await worldApi.desilenciarA(username);
		silenciados = silenciados.filter((x) => x.username.toLowerCase() !== username.toLowerCase());
		toast.show('success', `Dejaste de silenciar a @${username}`);
	}

	onMount(() => void cargar());
</script>

<svelte:head><title>Bloqueados y silenciados — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">Bloqueados y silenciados</h1>
	{#if cargando}
		<div class="mt-3 flex flex-col gap-3" aria-busy="true">
			<Skeleton variant="rect" height="60px" />
			<Skeleton variant="rect" height="60px" />
		</div>
	{:else if fallo}
		<p class="mt-3 text-body text-ink-600">
			No se pudo cargar la lista. <Button variant="brand" onclick={() => cargar()}>Reintentar</Button>
		</p>
	{:else}
		<h2 class="mt-4 font-display text-lg font-bold text-ink-900">Bloqueados ({bloqueados.length})</h2>
		{#if bloqueados.length === 0}
			<p class="mt-1 text-body text-ink-600">No bloqueaste a nadie.</p>
		{:else}
			<ul class="mt-2 flex flex-col gap-2">
				{#each bloqueados as b (b.username)}
					<li class="flex items-center justify-between rounded-md border border-ink-300 bg-paper-raised p-2">
						<a href={`/user/${b.username}`} class="font-bold underline">@{b.username}</a>
						<Button variant="ghost" onclick={() => deshacerBloqueo(b.username)}>Desbloquear</Button>
					</li>
				{/each}
			</ul>
		{/if}
		<h2 class="mt-4 font-display text-lg font-bold text-ink-900">Silenciados ({silenciados.length})</h2>
		{#if silenciados.length === 0}
			<p class="mt-1 text-body text-ink-600">No silenciaste a nadie.</p>
		{:else}
			<ul class="mt-2 flex flex-col gap-2">
				{#each silenciados as s (s.username)}
					<li class="flex items-center justify-between rounded-md border border-ink-300 bg-paper-raised p-2">
						<a href={`/user/${s.username}`} class="font-bold underline">@{s.username}</a>
						<Button variant="ghost" onclick={() => deshacerSilencio(s.username)}>Quitar silencio</Button>
					</li>
				{/each}
			</ul>
		{/if}
	{/if}
</main>
