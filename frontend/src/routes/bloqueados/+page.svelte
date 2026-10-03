<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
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
	import EstadoVista from '$lib/design-system/primitives/EstadoVista.svelte';

	let bloqueados: Array<{ username: string }> = $state([]);
	let silenciados: Array<{ username: string }> = $state([]);
	let cargando = $state(true);
	let fallo = $state(false);

	// Propósito: trae ambas listas con sesión; sin sesión redirige a login.
	// Si falla la red, muestra reintento.
	const cargar = async () => {
		if (!session.getAutenticado() && !session.getCargando()) {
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

	const deshacerBloqueo = async (username: string) => {
		await worldApi.desbloquearA(username);
		bloqueados = bloqueados.filter((x) => x.username.toLowerCase() !== username.toLowerCase());
		toast.show('success', `Desbloqueaste a @${username}`);
	}

	const deshacerSilencio = async (username: string) => {
		await worldApi.desilenciarA(username);
		silenciados = silenciados.filter((x) => x.username.toLowerCase() !== username.toLowerCase());
		toast.show('success', `Dejaste de silenciar a @${username}`);
	}

	onMount(() => void cargar());
</script>

<svelte:head><title>Bloqueados y silenciados — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">Bloqueados y silenciados</h1>
	<EstadoVista
		cargando={cargando}
		error={fallo ? caida('cargar la lista.') : null}
		vacio={bloqueados.length === 0 && silenciados.length === 0}
		tituloVacio="Nada por acá"
		textoVacio="No bloqueaste ni silenciaste a nadie."
		onreintentar={() => cargar()}
	>
		<h2 class="mt-4 font-display text-lg font-bold text-ink-900">Bloqueados ({bloqueados.length})</h2>
		{#if bloqueados.length === 0}
			<p class="mt-1 text-body text-ink-600">No bloqueaste a nadie.</p>
		{:else}
			<ul class="mt-2 flex flex-col gap-2">
				{#each bloqueados as b (b.username)}
					<li class="flex items-center justify-between rounded-md border border-ink-300 bg-paper-raised p-2">
						<a href={`/user/${b.username}`} class="flex items-center gap-2 font-bold underline">
							<span aria-hidden="true" class="flex h-8 w-8 items-center justify-center rounded-full bg-ink-300 font-display text-sm text-ink-900 uppercase">
								{b.username.slice(0, 1)}
							</span>
							@{b.username}</a
						>
						<Button variant="ghost" onclick={() => deshacerBloqueo(b.username)}>Deshacer</Button>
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
						<a href={`/user/${s.username}`} class="flex items-center gap-2 font-bold underline">
							<span aria-hidden="true" class="flex h-8 w-8 items-center justify-center rounded-full bg-ink-300 font-display text-sm text-ink-900 uppercase">
								{s.username.slice(0, 1)}
							</span>
							@{s.username}</a
						>
						<Button variant="ghost" onclick={() => deshacerSilencio(s.username)}>Deshacer</Button>
					</li>
				{/each}
			</ul>
		{/if}
	</EstadoVista>
</main>
