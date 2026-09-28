<script lang="ts">
	/**
	 * @component FeedCard
	 * @description Card del feed estilo red social: header con avatar,
	 *              nombre, tiempo y terreno; cuerpo; foto si hay; barra
	 *              de acciones (chat, ver, resolver si es propia).
	 *
	 * @prop {Posta} posta - Posta del feed (GET /feed).
	 * @prop {string|null} terreno - Nombre del terreno del autor, si se conoce.
	 * @prop {string|null} parcela - Coordenadas "x,y" del terreno, si se conocen.
	 * @prop {() => void} onresolver - Callback tras resolver con éxito.
	 */
	import { goto } from '$app/navigation';
	import { postasApi } from '$lib/features/postas/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { haceRelativo } from '$lib/utils/format';
	import type { Posta } from '$lib/domain/posta';

	interface Props {
		posta: Posta;
		terreno?: string | null;
		parcela?: string | null;
		onresolver?: () => void;
	}

	let { posta, terreno = null, parcela = null, onresolver }: Props = $props();

	// Propósito: resolver es idempotente en el backend; ante éxito se avisa
	// al padre para recargar el feed, ante error se muestra el motivo.
	async function resolver() {
		try {
			await postasApi.resolver(posta.id);
			toast.show('success', 'Posta resuelta');
			onresolver?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo resolver');
		}
	}

	let esMia = $derived(session.esAutor(posta.author_id));
	let inicial = $derived((posta.author_username ?? '?').slice(0, 1).toUpperCase());
</script>

<article
	aria-label={`Posta de ${posta.author_username}: ${posta.titulo}`}
	class="rounded-none border border-ink-300 bg-paper-raised p-4 {posta.resolved ? 'opacity-60' : ''}"
>
	<header class="flex items-center gap-3">
		<span
			aria-hidden="true"
			class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-900 font-display text-lg font-black text-white"
		>
			{inicial}
		</span>
		<div class="min-w-0">
			<p class="truncate font-display text-body font-bold text-ink-900">{posta.author_username}</p>
			<p class="truncate text-caption text-ink-600">
				{haceRelativo(posta.created_at)}
				{#if terreno && terreno !== posta.author_username}
					<span> · {terreno}</span>
				{:else if parcela}
					<span> · Terreno T-{parcela}</span>
				{/if}
				{#if posta.resolved}
					<span> · Resuelta</span>
				{/if}
			</p>
		</div>
	</header>

	<h2 class="mt-3 font-display text-display font-bold text-ink-900">{posta.titulo}</h2>
	{#if posta.cuerpo?.trim()}
		<p class="mt-1 line-clamp-4 max-w-prose text-body leading-relaxed text-ink-700">{posta.cuerpo}</p>
	{/if}

	{#if posta.foto}
		<img
			src={posta.foto}
			alt={`Foto de ${posta.titulo}`}
			loading="lazy"
			class="mt-3 aspect-video max-h-96 w-full rounded-none border border-ink-200 object-cover"
		/>
	{/if}

	{#if posta.zone || posta.tag}
		<p class="mt-2 text-caption text-ink-600">
			{#if posta.zone}{posta.zone}{/if}
			{#if posta.zone && posta.tag} · {/if}
			{#if posta.tag}#{posta.tag}{/if}
		</p>
	{/if}

	<div class="mt-3 flex flex-wrap items-center gap-4 border-t border-ink-200 pt-3">
		<button
			type="button"
			class="min-h-[44px] cursor-pointer text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand"
			onclick={() => goto(`/postas/${posta.id}`)}
		>
			Ver
		</button>
		<button
			type="button"
			class="min-h-[44px] cursor-pointer text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand"
			onclick={() => goto(`/postas/${posta.id}`)}
		>
			Chat
		</button>
		{#if esMia && !posta.resolved}
			<button
				type="button"
				class="min-h-[44px] cursor-pointer text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand"
				onclick={resolver}
			>
				Resolver
			</button>
		{/if}
	</div>
</article>
