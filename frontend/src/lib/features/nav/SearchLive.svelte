<!--
TYPE: Functional
ROLE: Buscador global con resultados vivos agrupados
RESPONSIBILITY: Envolver SearchField y mostrar un panel con secciones
colapsables (Publicaciones, Personas, Grupos); navegar al elegir.
MAIN OPERATION: Debounce 250ms y pide feed+personas+grupos en paralelo.
-->
<script lang="ts">
	import { goto } from '$app/navigation';
	import SearchField from '$lib/design-system/primitives/SearchField.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import { worldApi } from '$lib/features/world';
	import { shortTitle } from '$lib/contracts/doc';
	import type { Post } from '$lib/domain/post';

	type Person = { username: string; foto_url: string | null; bio: string | null };
	type Group = { slug: string; nombre: string; foto_url: string | null };

	type Props = {
		/** Id del input (lo asocia el label externo). */
		id: string;
		/** Texto del campo (two-way, lo maneja el padre). */
		value: string;
		/** Placeholder visible. */
		placeholder?: string;
		/** true = panel vivo con secciones; false = input pelado. */
		dropdown?: boolean;
		/** Tecleo (el padre filtra en vivo en /feed). */
		oninput?: () => void;
		/** Teclas (el padre manda Enter a /buscar). */
		onkeydown?: (e: KeyboardEvent) => void;
	};

	let { id, value = $bindable(''), placeholder = '', dropdown = true, oninput, onkeydown }: Props = $props();

	let abierto = $state(false);
	let buscando = $state(false);
	let posts: Post[] = $state([]);
	let people: Person[] = $state([]);
	let groups: Group[] = $state([]);
	let timer: ReturnType<typeof setTimeout> | null = null;
	let box: HTMLDivElement | null = $state(null);

	const q = $derived(value.trim());
	const hay = $derived(posts.length + people.length + groups.length > 0);

	const runSearch = async (text: string): Promise<void> => {
		if (text.length < 2) {
			posts = [];
			people = [];
			groups = [];
			buscando = false;
			return;
		}
		buscando = true;
		try {
			const [p, per, gru] = await Promise.all([
				worldApi.feed(5, 0, { q: text }).catch(() => []),
				worldApi.searchPeople(text).catch(() => []),
				worldApi.searchGroups(text).catch(() => [])
			]);
			if (value.trim() !== text) return;
			posts = p;
			people = per.slice(0, 5);
			groups = gru.slice(0, 5);
			abierto = true;
		} finally {
			if (value.trim() === text) buscando = false;
		}
	};

	const alEscribir = (): void => {
		oninput?.();
		if (!dropdown) return;
		if (timer) clearTimeout(timer);
		const text = value.trim();
		if (text.length < 2) {
			posts = [];
			people = [];
			groups = [];
			abierto = false;
			buscando = false;
			return;
		}
		buscando = true;
		timer = setTimeout(() => void runSearch(text), 250);
	};

	const ir = (href: string): void => {
		abierto = false;
		value = '';
		posts = [];
		people = [];
		groups = [];
		void goto(href);
	};

	const onWindowClick = (e: MouseEvent): void => {
		if (!abierto || !box) return;
		if (!box.contains(e.target as Node)) abierto = false;
	};

	const alTecla = (e: KeyboardEvent): void => {
		if (e.key === 'Escape' && abierto) {
			abierto = false;
			(e.target as HTMLInputElement).blur();
			return;
		}
		onkeydown?.(e);
	};

	$effect(() => {
		window.addEventListener('click', onWindowClick);
		return () => window.removeEventListener('click', onWindowClick);
	});
</script>

<div class="relative w-full" bind:this={box}>
	<SearchField
		{id}
		bind:value
		oninput={alEscribir}
		onkeydown={alTecla}
		{placeholder}
		autocomplete="off"
		role="combobox"
		aria-expanded={dropdown && abierto}
		aria-controls="{id}-resultados"
	/>
	{#if dropdown && abierto && q.length >= 2}
		<div
			id="{id}-resultados"
			role="listbox"
			aria-label="Resultados para «{q}»"
			class="absolute top-full right-0 left-0 z-flotante mt-1 max-h-[60vh] overflow-y-auto border border-ink-300 bg-paper-raised shadow-md"
		>
			{#if buscando && !hay}
				<p class="px-3 py-4 text-body text-ink-600">Buscando…</p>
			{:else if !hay && !buscando}
				<p class="px-3 py-4 text-body text-ink-600">
					Nada para «{q}».
					<button type="button" class="font-semibold text-ink-900 underline" onclick={() => ir(`/buscar?q=${encodeURIComponent(q)}`)}>
						Ver todo igual
					</button>
				</p>
			{:else}
				{#if posts.length > 0}
					<details open class="border-b border-ink-200">
						<summary class="cursor-pointer px-3 py-2 text-caption font-bold tracking-wide text-ink-600 uppercase">
							Publicaciones ({posts.length})
						</summary>
						<ul>
							{#each posts as p (p.id)}
								<li>
									<button
										type="button"
										role="option"
										aria-selected="false"
										onclick={() => ir(`/feed?post=${p.id}`)}
										class="block w-full truncate px-3 py-2 text-left text-body hover:bg-ink-100"
									>
										{shortTitle(p.doc ?? [])} <span class="text-ink-500">· {p.author_username}</span>
									</button>
								</li>
							{/each}
						</ul>
					</details>
				{/if}
				{#if people.length > 0}
					<details open class="border-b border-ink-200">
						<summary class="cursor-pointer px-3 py-2 text-caption font-bold tracking-wide text-ink-600 uppercase">
							Personas ({people.length})
						</summary>
						<ul>
							{#each people as per (per.username)}
								<li>
									<button
										type="button"
										role="option"
										aria-selected="false"
										onclick={() => ir(`/user/${per.username}`)}
										class="flex w-full items-center gap-2 px-3 py-2 text-left text-body hover:bg-ink-100"
									>
										<Avatar username={per.username} fotoUrl={per.foto_url} tamano={24} />
										<span class="truncate">@{per.username}</span>
									</button>
								</li>
							{/each}
						</ul>
					</details>
				{/if}
				{#if groups.length > 0}
					<details open>
						<summary class="cursor-pointer px-3 py-2 text-caption font-bold tracking-wide text-ink-600 uppercase">
							Grupos ({groups.length})
						</summary>
						<ul>
							{#each groups as g (g.slug)}
								<li>
									<button
										type="button"
										role="option"
										aria-selected="false"
										onclick={() => ir(`/grupo/${g.slug}`)}
										class="block w-full truncate px-3 py-2 text-left text-body hover:bg-ink-100"
									>
										{g.nombre}
									</button>
								</li>
							{/each}
						</ul>
					</details>
				{/if}
				<button
					type="button"
					onclick={() => ir(`/buscar?q=${encodeURIComponent(q)}`)}
					class="block w-full border-t border-ink-200 px-3 py-2 text-center text-body font-semibold text-ink-900 hover:bg-ink-100"
				>
					Ver todos los resultados
				</button>
			{/if}
		</div>
	{/if}
</div>
