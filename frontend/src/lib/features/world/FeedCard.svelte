<script lang="ts">
	/**
	 * @component FeedCard
	 * @description Card del feed: chapa de parcela visible (el dato que
	 *              ordena), autor, terreno, hace-cuánto, título, cuerpo, zona
	 *              y acciones (chat, resolver, ver). La resuelta se atenúa.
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
</script>

<article
	aria-label={`Posta de ${posta.author_username}: ${posta.titulo}`}
	class="rounded-md border border-ink-300 bg-paper-raised p-6 {posta.resolved
		? 'opacity-60'
		: ''}"
>
	{#if parcela}
		<p class="inline-block rounded-sm bg-ink-900 px-2 py-1 text-micro font-bold text-white">
			Parcela {parcela}
		</p>
	{/if}
	<p class="mt-1 text-caption font-normal text-ink-600">
		{posta.author_username}
		{#if terreno}
			<span> · {terreno}</span>
		{/if}
		<span> · {haceRelativo(posta.created_at)}</span>
		{#if posta.resolved}
			<span> · Resuelta</span>
		{/if}
	</p>

	<h2 class="mt-2 font-display text-display font-bold text-ink-900">{posta.titulo}</h2>
	{#if posta.cuerpo?.trim()}
		<p class="mt-2 line-clamp-4 max-w-prose text-body leading-relaxed text-ink-700">{posta.cuerpo}</p>
	{/if}

	{#if posta.zone || posta.tag}
		<p class="mt-2 text-caption text-ink-600">
			{#if posta.zone}{posta.zone}{/if}
			{#if posta.zone && posta.tag} · {/if}
			{#if posta.tag}#{posta.tag}{/if}
		</p>
	{/if}

	<div class="mt-4 flex flex-wrap items-center gap-4 border-t border-ink-200 pt-3">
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
