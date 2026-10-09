<script lang="ts">
	/**
	 * @page Grupos
	 * @description Mis grupos activos con acceso al detalle y a la creación.
	 * Sin grupos muestra estado vacío honesto con CTA a crear.
	 */
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session.svelte';
	import { worldApi } from '$lib/features/world/api';
	import ViewState from '$lib/design-system/primitives/ViewState.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';

	type Group = { slug: string; nombre: string; foto: string | null };

	let ready = $state(false);
	let groups = $state<Group[]>([]);
	let loading = $state(true);
	let error = $state<string | null>(null);

	$effect(() => {
		if (!session.isLoading() && !ready) {
			ready = true;
			if (!session.isAuthenticated()) {
				void goto('/login?redirect=/grupos');
				return;
			}
			void loadGroups();
		}
	});

	const loadGroups = async (): Promise<void> => {
		loading = true;
		error = null;
		try {
			groups = await worldApi.myGroups();
		} catch {
			error = 'No se pudieron cargar tus grupos.';
		} finally {
			loading = false;
		}
	};

	onMount(() => {
		if (ready && session.isAuthenticated() && groups.length === 0 && !error) void loadGroups();
	});
</script>

<svelte:head><title>Grupos — Posta</title></svelte:head>

<div class="mx-auto flex max-w-3xl flex-col gap-3 px-2 pt-2 sm:px-4">
	<div class="flex items-center justify-between">
		<h1 class="text-title font-bold">GRUPOS</h1>
		{#if loading || error || groups.length > 0}
			<Button onclick={() => void goto('/grupos/nuevo')}><Icon name="Plus" /> Crear grupo</Button>
		{/if}
	</div>
	<ViewState
		cargando={loading}
		{error}
		onreintentar={loadGroups}
		vacio={!loading && !error && groups.length === 0}
		titleVacio="Todavía no estás en ningún grupo"
		textVacio="Creá uno para organizar salidas, compras o el club del barrio."
		etiquetaActionVacio="Crear grupo"
		onactionVacio={() => void goto('/grupos/nuevo')}
	>
		{#snippet children()}
			<ul class="flex flex-col gap-2">
				{#each groups as g (g.slug)}
					<li>
						<a
							href={`/grupo/${g.slug}`}
							class="flex items-center gap-3 border border-ink-200 bg-paper-raised px-3 py-2 hover:bg-ink-100"
						>
							<Avatar username={g.nombre} fotoUrl={g.foto} tamano={40} />
							<span class="flex-1">
								<span class="block font-semibold">{g.nombre}</span>
								<span class="block text-caption text-ink-600">@{g.slug}</span>
							</span>
							<Icon name="ChevronRight" decorativo />
						</a>
					</li>
				{/each}
			</ul>
		{/snippet}
	</ViewState>
</div>
