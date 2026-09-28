<script lang="ts">
	/**
	 * @component FeedCard
	 * @description Card del feed estilo red social: header en una línea,
	 *              zona como tag que filtra, contadores, preview del chat
	 *              y barra de acciones (chatear, encuentro, guardar, resolver).
	 *
	 * @prop {Posta} posta - Posta del feed (GET /feed o /cuenta/guardados).
	 * @prop {() => void} onresolver - Callback tras resolver con éxito.
	 * @prop {() => void} onguardar - Callback tras toggle de guardado.
	 */
	import { goto } from '$app/navigation';
	import { postasApi } from '$lib/features/postas/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { haceRelativo } from '$lib/utils/format';

	import type { Posta } from '$lib/domain/posta';

	interface Props {
		posta: Posta;
		onresolver?: () => void;
		onguardar?: () => void;
	}

	let { posta, onresolver, onguardar }: Props = $props();

	// Propósito: resolver es idempotente en el backend; ante éxito se avisa
	// al padre para recargar, ante error se muestra el motivo.
	async function resolver() {
		try {
			await postasApi.resolver(posta.id);
			toast.show('success', 'Posta resuelta');
			onresolver?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo resolver');
		}
	}

	// Propósito: toggle de guardado con sesión; sin sesión va a /login.
	// El estado visual lo sincroniza el padre vía onguardar.
	let guardando = $state(false);
	async function toggleGuardar() {
		if (!session.autenticado) {
			await goto('/login');
			return;
		}
		guardando = true;
		try {
			if (posta.guardada) await postasApi.desguardar(posta.id);
			else await postasApi.guardar(posta.id);
			onguardar?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo guardar');
		} finally {
			guardando = false;
		}
	}

	let esMia = $derived(session.esAutor(posta.author_id));
	let inicial = $derived((posta.author_username ?? '?').slice(0, 1).toUpperCase());
</script>

<article
	aria-label={`Posta de ${posta.author_username}: ${posta.titulo}`}
	class="rounded-none border border-ink-300 bg-paper-raised p-4 {posta.resolved ? 'opacity-60' : ''}"
>
	<header class="flex items-center gap-2">
		<span
			aria-hidden="true"
			class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-900 font-display text-lg font-black text-white"
		>
			{inicial}
		</span>
		<p class="min-w-0 flex-1 truncate font-display text-body font-bold text-ink-900">
			{posta.author_username}
			<span class="font-normal text-ink-600"> · {haceRelativo(posta.created_at)}</span>
			{#if posta.resolved}<span class="font-normal text-ink-600"> · Resuelta</span>{/if}
		</p>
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

	{#if posta.zone}
		<p class="mt-2">
			<button
				type="button"
				class="min-h-[44px] cursor-pointer rounded-none border border-ink-300 bg-paper px-2 text-caption font-bold text-brand underline-offset-4 hover:border-brand hover:underline"
				aria-label={`Filtrar por zona ${posta.zone}`}
				onclick={() => goto(`/feed?zona=${encodeURIComponent(posta.zone ?? '')}`)}
			>
				{posta.zone}
			</button>
		</p>
	{/if}

	<p class="mt-2 text-caption text-ink-600" aria-label="Contadores">
		{posta.vistas ?? 0} vistas · {posta.n_mensajes ?? 0} mensajes · {posta.n_guardados ?? 0} guardados
	</p>

	{#if (posta.ultimos_mensajes?.length ?? 0) > 0}
		<ul class="mt-2 flex flex-col gap-1 border-t border-ink-200 pt-2" aria-label="Últimos mensajes">
			{#each posta.ultimos_mensajes!.slice(0, 2) as m}
				<li class="truncate text-body text-ink-700">
					<span class="font-bold text-ink-900">{m.author_username}:</span>
					{m.cuerpo}
				</li>
			{/each}
		</ul>
		<button
			type="button"
			class="min-h-[44px] cursor-pointer text-body font-semibold text-brand underline underline-offset-4"
			aria-label={`Ver chat de ${posta.titulo}`}
			onclick={() => goto(`/postas/${posta.id}`)}
		>
			Ver chat
		</button>
	{/if}

	<div class="mt-1 flex flex-wrap items-center gap-2 border-t border-ink-200 pt-1">
		<button
			type="button"
			class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand"
			aria-label={`Chatear en ${posta.titulo}`}
			onclick={() => goto(`/postas/${posta.id}`)}
		>
			Chatear
		</button>
		<button
			type="button"
			class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand"
			aria-label={`Proponer encuentro en ${posta.titulo}`}
			onclick={() => goto(`/postas/${posta.id}`)}
		>
			Encuentro
		</button>
		<button
			type="button"
			class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand"
			aria-label={posta.guardada ? `Sacar de guardadas ${posta.titulo}` : `Guardar ${posta.titulo}`}
			aria-pressed={posta.guardada ? 'true' : 'false'}
			disabled={guardando}
			onclick={toggleGuardar}
		>
			{posta.guardada ? 'Guardada' : 'Guardar'}
		</button>
		{#if esMia && !posta.resolved}
			<button
				type="button"
				class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand"
				onclick={resolver}
			>
				Resolver
			</button>
		{/if}
	</div>
</article>
