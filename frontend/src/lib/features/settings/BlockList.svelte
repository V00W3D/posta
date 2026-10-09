<script lang="ts">
	/**
	 * @component BlockList
	 * @description Own blocked and muted lists with undo and toast.
	 * Rendered inside ajustes/bloqueados; /bloqueados redirects there.
	 */
	import { worldApi } from '$lib/features/world/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	type Account = { username: string };

	let blocked: Account[] = $state([]);
	let muted: Account[] = $state([]);
	let loading = $state(true);
	let failed = $state(false);

	// Purpose: fetch both lists; shell guarantees session, retry on net fail.
	const load = async () => {
		loading = true;
		failed = false;
		try {
			const [b, m] = await Promise.all([
				worldApi['misBloqueados'](),
				worldApi['misSilenciados']()
			]);
			blocked = b;
			muted = m;
		} catch {
			failed = true;
		} finally {
			loading = false;
		}
	}

	// Purpose: only drop from view on server confirm; else keep + toast.
	const undoBlock = async (username: string) => {
		try {
			await worldApi['desbloquearA'](username);
			blocked = blocked.filter((x) => x.username.toLowerCase() !== username.toLowerCase());
			toast.show('success', `Desbloqueaste a @${username}`);
		} catch (e) {
			toast.error(e, 'desbloquear');
		}
	}

	const undoMute = async (username: string) => {
		try {
			await worldApi['desilenciarA'](username);
			muted = muted.filter((x) => x.username.toLowerCase() !== username.toLowerCase());
			toast.show('success', `Dejaste de silenciar a @${username}`);
		} catch (e) {
			toast.error(e, 'silenciar');
		}
	}

	let started = $state(false);
	$effect(() => {
		if (!session.isLoading() && !started) {
			started = true;
			void load();
		}
	});
</script>

{#if loading}
	<p class="mt-1 text-body text-ink-600">Cargando lista…</p>
{:else if failed}
	<p role="alert" class="mt-1 text-body text-danger">
		No se pudo cargar la lista. <button type="button" class="font-bold underline" onclick={() => void load()}>Reintentar</button>
	</p>
{:else}
	{#if blocked.length === 0 && muted.length === 0}
		<p class="mt-1 text-body text-ink-600">No bloqueaste ni silenciaste a nadie.</p>
	{/if}
	{@render accountList('Bloqueados', blocked, 'No bloqueaste a nadie.', undoBlock)}
	{@render accountList('Silenciados', muted, 'No silenciaste a nadie.', undoMute)}
{/if}

{#snippet accountList(title: string, accounts: Account[], empty: string, onUndo: (u: string) => void)}
	<h2 class="mt-4 font-display text-lg font-bold text-ink-900">{title} ({accounts.length})</h2>
	{#if accounts.length === 0}
		<p class="mt-1 text-body text-ink-600">{empty}</p>
	{:else}
		<ul class="mt-2 flex flex-col gap-2">
			{#each accounts as c (c.username)}
				<li class="flex items-center justify-between border border-ink-300 bg-paper-raised p-2">
					<a href={`/user/${c.username}`} class="flex items-center gap-2 font-bold underline">
						<Avatar username={c.username} />
						@{c.username}</a
					>
					<Button variant="ghost" onclick={() => onUndo(c.username)}>Deshacer</Button>
				</li>
			{/each}
		</ul>
	{/if}
{/snippet}
