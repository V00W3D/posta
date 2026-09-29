<script lang="ts">
	/**
	 * @component SolicitudesPage
	 * @description Solicitudes de seguimiento recibidas y pendientes de responder.
	 * Sin PRIV-02 toda solicitud queda aceptada: la lista viene vacía con estado.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { worldApi } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	let pendientes = $state<Array<{ username: string }>>([]);
	let cargando = $state(true);
	let fallo = $state(false);

	// Propósito: solo con sesión; sin ella se invita a entrar. Si falla,
	// se ofrece reintentar sin romper la página.
	async function cargar() {
		cargando = true;
		fallo = false;
		try {
			const r = await worldApi.misSolicitudes();
			pendientes = r.pendientes;
		} catch {
			fallo = true;
		} finally {
			cargando = false;
		}
	}

	onMount(() => {
		if (!session.autenticado) void goto('/login?redirect=/solicitudes');
		else void cargar();
	});
</script>

<svelte:head><title>Solicitudes — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">Solicitudes de seguimiento</h1>
	{#if cargando}
		<div class="mt-3 flex flex-col gap-2" aria-busy="true">
			<Skeleton variant="text" width="70%" />
			<Skeleton variant="text" width="50%" />
		</div>
	{:else if fallo}
		<div class="mt-3 rounded-md border border-ink-300 bg-paper-raised p-6 text-center">
			<p class="text-body text-ink-600">No se pudieron cargar las solicitudes.</p>
			<div class="mt-3 flex justify-center">
				<Button variant="brand" onclick={() => cargar()}>Reintentar</Button>
			</div>
		</div>
	{:else if pendientes.length === 0}
		<p class="mt-3 rounded-md border border-dashed border-ink-300 p-6 text-center text-body text-ink-600">
			No tenés solicitudes pendientes. Cuando alguien quiera seguirte, va a aparecer acá.
		</p>
	{:else}
		<ul class="mt-3 flex flex-col gap-2">
			{#each pendientes as p (p.username)}
				<li class="flex items-center gap-2 rounded-md border border-ink-300 bg-paper-raised p-2">
					<a
						href="/user/{p.username}"
						class="min-w-0 flex-1 truncate text-body font-bold underline hover:text-brand"
					>
						{p.username}
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</main>
