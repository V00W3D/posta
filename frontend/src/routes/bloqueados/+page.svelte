<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component BloqueadosPage
	 * @description Listas propias de bloqueados y silenciados con deshacer y toast.
	 */
	import { goto } from '$app/navigation';
	import { worldApi } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EstadoVista from '$lib/design-system/primitives/ViewState.svelte';

	let bloqueados: Array<{ username: string }> = $state([]);
	let silenciados: Array<{ username: string }> = $state([]);
	let loading = $state(true);
	let fallo = $state(false);

	// Propósito: trae ambas listas con sesión; sin sesión redirige a login.
	// Si falla la red, muestra reintento.
	const cargar = async () => {
		if (!session.getAutenticado() && !session.getCargando()) {
			await goto('/login?redirect=/bloqueados');
			return;
		}
		loading = true;
		fallo = false;
		try {
			const [b, s] = await Promise.all([worldApi.misBloqueados(), worldApi.misSilenciados()]);
			bloqueados = b;
			silenciados = s;
		} catch {
			fallo = true;
		} finally {
			loading = false;
		}
	}

	// Propósito: solo se quita de la vista si el servidor confirma; si
	// falla se mantiene en la lista y se avisa con reintento.
	const deshacerBloqueo = async (username: string) => {
		try {
			await worldApi.desbloquearA(username);
			bloqueados = bloqueados.filter((x) => x.username.toLowerCase() !== username.toLowerCase());
			toast.show('success', `Desbloqueaste a @${username}`);
		} catch (e) {
			toast.error(e, 'desbloquear');
		}
	}

	const deshacerSilencio = async (username: string) => {
		try {
			await worldApi.desilenciarA(username);
			silenciados = silenciados.filter((x) => x.username.toLowerCase() !== username.toLowerCase());
			toast.show('success', `Dejaste de silenciar a @${username}`);
		} catch (e) {
			toast.error(e, 'silenciar');
		}
	}

	// Propósito: esperar a session.iniciar() del layout; el onMount directo
	// disparaba la carga sin sesión en recarga y caía a estado de error.
	let sessionReady = $state(false);
	$effect(() => {
		if (!session.getCargando() && !sessionReady) {
			sessionReady = true;
			void cargar();
		}
	});
</script>

<svelte:head><title>Bloqueados y silenciados — Posta</title></svelte:head>

<main class="mx-auto w-full max-w-xl px-3 py-4">
	<h1 class="font-display text-xl font-bold text-ink-900">Bloqueados y silenciados</h1>
	<EstadoVista
		cargando={loading}
		error={fallo ? caida('cargar la lista.') : null}
		vacio={bloqueados.length === 0 && silenciados.length === 0}
		titleVacio="Nada por acá"
		textVacio="No bloqueaste ni silenciaste a nadie."
		onreintentar={() => cargar()}
	>
		{@render listaCuentas('Bloqueados', bloqueados, 'No bloqueaste a nadie.', deshacerBloqueo)}
		{@render listaCuentas('Silenciados', silenciados, 'No silenciaste a nadie.', deshacerSilencio)}
	</EstadoVista>
	{#snippet listaCuentas(titulo: string, cuentas: Array<{ username: string }>, vacio: string, ondeshacer: (u: string) => void)}
			<h2 class="mt-4 font-display text-lg font-bold text-ink-900">{titulo} ({cuentas.length})</h2>
			{#if cuentas.length === 0}
				<p class="mt-1 text-body text-ink-600">{vacio}</p>
			{:else}
				<ul class="mt-2 flex flex-col gap-2">
					{#each cuentas as c (c.username)}
						<li class="flex items-center justify-between border border-ink-300 bg-paper-raised p-2">
							<a href={`/user/${c.username}`} class="flex items-center gap-2 font-bold underline">
								<Avatar username={c.username} tamano={32} />
								@{c.username}</a
							>
							<Button variant="ghost" onclick={() => ondeshacer(c.username)}>Deshacer</Button>
						</li>
					{/each}
				</ul>
			{/if}
		{/snippet}
</main>
