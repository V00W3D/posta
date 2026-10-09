<!--
TYPE: Functional
ROLE: Página /buscar (búsqueda por categorías).
RESPONSIBILITY: ?q= con pestañas Publicaciones, Personas y Grupos; todo en la URL.
MAIN OPERATION: Lee page.url, pide a la API por pestaña y dibuja la lista.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Tabs from '$lib/design-system/primitives/Tabs.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import ViewState from '$lib/design-system/primitives/ViewState.svelte';
	import FeedCard from '$lib/features/world/FeedCard.svelte';
	import { worldApi } from '$lib/features/world/api';
	import type { Post } from '$lib/domain/post';

	type Person = { username: string; foto_url: string | null; bio: string | null };
	type Group = { slug: string; nombre: string; foto_url: string | null };

	const TABS = [
		{ id: 'publicaciones', etiqueta: 'Publicaciones' },
		{ id: 'personas', etiqueta: 'Personas' },
		{ id: 'grupos', etiqueta: 'Grupos' }
	];

	let q = $derived(page.url.searchParams.get('q')?.trim() ?? '');
	let tab = $derived(page.url.searchParams.get('tab') ?? 'publicaciones');

	let posts = $state<Post[]>([]);
	let people = $state<Person[]>([]);
	let groups = $state<Group[]>([]);
	let loading = $state(false);
	let failed = $state(false);

	// Propósito: cada búsqueda (texto o pestaña) dispara su propio pedido;
	// la carrera se ignora por marca: solo vale la última respuesta.
	$effect(() => {
		const query = q;
		const active = tab;
		if (!query) {
			posts = [];
			people = [];
			groups = [];
			failed = false;
			return;
		}
		let alive = true;
		loading = true;
		failed = false;
		const done = () => {
			if (alive) loading = false;
		};
		if (active === 'personas') {
			worldApi
				.searchPeople(query)
				.then((r) => {
					if (alive) people = r;
				})
				.catch(() => {
					if (alive) failed = true;
				})
				.finally(done);
		} else if (active === 'grupos') {
			worldApi
				.searchGroups(query)
				.then((r) => {
					if (alive) groups = r;
				})
				.catch(() => {
					if (alive) failed = true;
				})
				.finally(done);
		} else {
			worldApi
				.feed(20, 0, { q: query })
				.then((r) => {
					if (alive) posts = r;
				})
				.catch(() => {
					if (alive) failed = true;
				})
				.finally(done);
		}
		return () => {
			alive = false;
		};
	});

	const goTab = (id: string) => {
		const next = new URLSearchParams(page.url.searchParams.toString());
		if (id === 'publicaciones') next.delete('tab');
		else next.set('tab', id);
		void goto(`/buscar?${next.toString()}`, { replaceState: true, noScroll: true, keepFocus: true });
	};

	const goSearch = (e: SubmitEvent) => {
		e.preventDefault();
		const input = (e.target as HTMLFormElement).querySelector('input');
		const next = new URLSearchParams(page.url.searchParams.toString());
		const value = input?.value.trim() ?? '';
		if (value) next.set('q', value);
		else next.delete('q');
		void goto(`/buscar?${next.toString()}`, { replaceState: true, noScroll: true });
	};
</script>

<svelte:head>
	<title>Buscar — Posta</title>
</svelte:head>

<div class="mx-auto w-full max-w-reading px-2">
	<h1 class="font-display text-lg font-bold text-ink-900">BUSCAR</h1>
	<form onsubmit={goSearch} class="mt-2 flex gap-2" role="search">
		<label for="buscar-q" class="sr-only">Buscar en Posta</label>
		<input
			id="buscar-q"
			type="search"
			name="q"
			value={q}
			placeholder="Publicaciones, personas, grupos…"
			class="min-h-[44px] min-w-0 flex-1 rounded-none border-2 border-ink-300 bg-paper px-3 py-1 text-body text-ink-900"
		/>
		<button
			type="submit"
			class="inline-flex min-h-[44px] items-center bg-brand px-4 font-semibold text-white"
		>
			Buscar
		</button>
	</form>
	<Tabs tabs={TABS} activa={tab} oncambio={goTab} />
	<div class="mt-4">
		<ViewState
			cargando={loading}
			error={failed ? 'No se pudo buscar. Probá de nuevo.' : null}
			vacio={(tab === 'personas' ? people.length : tab === 'grupos' ? groups.length : posts.length) === 0 && q !== ''}
			titleVacio={q ? 'Sin coincidencias' : 'Buscá algo'}
			textVacio={q
				? `Nada con «${q}» acá. Probá otra palabra u otra pestaña.`
				: 'Escribí arriba y elegí qué buscar.'}
			onreintentar={() => goTab(tab)}
		>
			{#if tab === 'personas'}
				<ul class="flex flex-col gap-2">
					{#each people as p (p.username)}
						<li>
							<a
								href="/user/{p.username}"
								class="flex min-h-[44px] items-center gap-3 rounded-none border-2 border-ink-200 bg-paper px-3 py-2 hover:border-ink-700"
							>
								<Avatar username={p.username} tamano={32} />
								<span class="min-w-0">
									<span class="block text-body font-semibold text-ink-900">@{p.username}</span>
									{#if p.bio}<span class="block truncate text-caption text-ink-600">{p.bio}</span>{/if}
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else if tab === 'grupos'}
				<ul class="flex flex-col gap-2">
					{#each groups as g (g.slug)}
						<li>
							<a
								href="/grupo/{g.slug}"
								class="flex min-h-[44px] items-center gap-3 rounded-none border-2 border-ink-200 bg-paper px-3 py-2 hover:border-ink-700"
							>
								<Avatar username={g.slug} tamano={32} />
								<span class="min-w-0">
									<span class="block text-body font-semibold text-ink-900">{g.nombre}</span>
									<span class="block truncate text-caption text-ink-600">@{g.slug}</span>
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<div class="flex flex-col gap-4">
					{#each posts as p (p.id)}
						<FeedCard post={p} />
					{/each}
				</div>
			{/if}
		</ViewState>
	</div>
</div>
