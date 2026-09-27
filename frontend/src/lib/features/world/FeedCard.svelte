<script lang="ts">
	/**
	 * @component FeedCard
	 * @description Card clásica del feed: avatar con inicial, autor, terreno,
	 *              hace-cuánto, título, cuerpo, zona y acciones (chat,
	 *              resolver, ver). La resuelta se muestra atenuada.
	 *
	 * @prop {Posta} posta - Posta del feed (GET /feed).
	 * @prop {string|null} terreno - Nombre del terreno del autor, si se conoce.
	 * @prop {() => void} onresolver - Callback tras resolver con éxito.
	 */
	import { goto } from '$app/navigation';
	import { postasApi } from '$lib/features/postas/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { haceRelativo } from '$lib/utils/format';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ZonaBadge from '$lib/features/postas/ZonaBadge.svelte';
	import { Check, MessageCircle } from '@lucide/svelte';
	import type { Posta } from '$lib/domain/posta';

	interface Props {
		posta: Posta;
		terreno?: string | null;
		onresolver?: () => void;
	}

	let { posta, terreno = null, onresolver }: Props = $props();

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

	let inicial = $derived(
		posta.author_username ? (posta.author_username[0]?.toUpperCase() ?? 'V') : 'V'
	);
	let esMia = $derived(session.esAutor(posta.author_id));
</script>

<article
	aria-label={`Posta de ${posta.author_username}: ${posta.titulo}`}
	class="rounded-xl border border-ink-300 bg-paper p-4 shadow-sm {posta.resolved
		? 'opacity-60'
		: ''}"
>
	<div class="flex items-center gap-2.5">
		<span
			class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-button-sm font-bold text-on-brand"
			aria-hidden="true">{inicial}</span
		>
		<div class="min-w-0 flex-1">
			<p class="truncate text-body font-bold text-ink-900">
				{posta.author_username}
				{#if terreno}
					<span class="font-normal text-caption text-ink-600">· {terreno}</span>
				{/if}
			</p>
			<p class="text-caption text-ink-600">{haceRelativo(posta.created_at)}</p>
		</div>
		{#if posta.resolved}
			<span class="rounded-full bg-ink-200 px-2 py-0.5 text-micro font-bold text-ink-600"
				>Resuelta</span
			>
		{/if}
	</div>

	<h2 class="mt-2.5 font-display text-lg leading-snug font-bold text-ink-900">{posta.titulo}</h2>
	{#if posta.cuerpo?.trim()}
		<p class="mt-1 line-clamp-4 text-body leading-relaxed text-ink-700">{posta.cuerpo}</p>
	{/if}

	<div class="mt-2 flex flex-wrap items-center gap-2">
		{#if posta.zone}
			<ZonaBadge zone={posta.zone} />
		{/if}
		{#if posta.tag}
			<span class="text-caption text-ink-600">#{posta.tag}</span>
		{/if}
	</div>

	<div class="mt-3 flex flex-wrap items-center gap-2 border-t border-ink-200 pt-3">
		<Button variant="secondary" size="sm" onclick={() => goto(`/postas/${posta.id}`)}>
			<MessageCircle size={14} aria-hidden="true" />
			<span>Chat</span>
		</Button>
		{#if esMia && !posta.resolved}
			<Button variant="ghost" size="sm" onclick={resolver}>
				<Check size={14} aria-hidden="true" />
				<span>Resolver</span>
			</Button>
		{/if}
		<Button variant="ghost" size="sm" onclick={() => goto(`/postas/${posta.id}`)}>Ver</Button>
	</div>
</article>
