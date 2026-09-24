<script lang="ts">
	/**
	 * @component PostaCard
	 * @description Tarjeta de posta con estética de anuncio clasificado de
	 *              diario: kicker de categoría, tipografía display para el
	 *              título, hairline en vez de sombra, y una elevación de
	 *              1px al pasar el mouse (nunca box-shadow difusa) —
	 *              deliberadamente distinto de la "card" con sombra flotante
	 *              típica de cualquier app genérica.
	 *
	 *              Acciones con pending propio cada una (resolver y borrar
	 *              nunca comparten spinner) y confirmación global.
	 *
	 * @prop {Posta} posta - Datos del posta a renderizar.
	 * @prop {() => void} [onchange] - Callback para recargar la lista tras una acción.
	 */

	import { postasApi } from '$lib/features/postas/api';
	import type { Posta } from '$lib/domain/posta';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { createAction } from '$lib/core/async.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { formatoFechaSeguro } from '$lib/utils/format';
	import Badge from '$lib/design-system/primitives/Badge.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import { MapPin } from '@lucide/svelte';

	interface Props {
		/** Datos del posta a renderizar. */
		posta: Posta;
		/** Callback para que el padre recargue la lista tras una acción. */
		onchange?: () => void;
	}

	let { posta, onchange }: Props = $props();

	/** Solo el autor ve acciones; la autorización real llega con auth. */
	let esAutor = $derived(session.esAutor(posta.author_id));
	let accent = $derived(categorias.acentoDe(posta.categoria));

	/** Cuerpos largos se colapsan; el umbral vive acá (presentación, no dominio). */
	const UMBRAL_CUERPO = 220;
	let cuerpoLargo = $derived((posta.cuerpo?.length ?? 0) > UMBRAL_CUERPO);
	let expandido = $state(false);
	let cuerpoVisible = $derived(
		!cuerpoLargo || expandido ? (posta.cuerpo ?? '') : (posta.cuerpo ?? '').slice(0, UMBRAL_CUERPO) + '…'
	);

	const resolver = createAction(() => postasApi.resolver(posta.id), {
		ok: 'Posta resuelto',
		fallback: 'Error al resolver',
		onDone: () => onchange?.()
	});

	const borrador = createAction(() => postasApi.borrar(posta.id), {
		ok: 'Posta borrado',
		fallback: 'Error al borrar',
		onDone: () => onchange?.()
	});

	async function handleDelete() {
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Borrar posta',
				message: `¿Borrar el posta «${posta.titulo}»? Esta acción no se puede deshacer.`,
				okLabel: 'Borrar',
				danger: true
			});
		} catch {
			// Ya hay una confirmación abierta: no se encola ni se borra nada.
			return;
		}
		if (ok) borrador.run();
	}
</script>

<article
	class="group flex flex-col border border-ink-200 bg-paper-raised px-5 pt-5 pb-4 transition-[border-color] duration-(--duration-base) hover:border-ink-300 {posta.resolved
		? 'opacity-60'
		: ''}"
	style="border-top: 2px solid {accent}; border-radius: var(--radius-xs);"
>
	<!-- Header: kicker + mapa -->
	<div class="mb-3 flex items-center justify-between gap-2">
		<div class="flex items-center gap-2">
			<Badge color={accent}>
				{categorias.etiquetaDe(posta.categoria)}
			</Badge>
			{#if posta.resolved}
				<Badge color="var(--color-success)">Resuelta</Badge>
			{/if}
		</div>
		{#if posta.lat !== null && posta.lng !== null}
			<a
				class="flex items-center gap-1 text-caption text-ink-600 transition-colors hover:text-ink-900"
				href="https://www.google.com/maps/search/?api=1&query={posta.lat},{posta.lng}"
				target="_blank"
				rel="noopener noreferrer"
			>
				<MapPin size={13} />
				<span>ver en mapa</span>
			</a>
		{/if}
	</div>

	<!-- Título + cuerpo -->
	<h3 class="font-display text-body-lg leading-snug font-semibold text-ink-900">
		<a href="/postas/{posta.id}" class="hover:text-brand">{posta.titulo}</a>
	</h3>
	{#if posta.cuerpo}
		<p class="mt-2 text-body leading-relaxed text-ink-700">{cuerpoVisible}</p>
		{#if cuerpoLargo}
			<button
				type="button"
				class="mt-1 cursor-pointer self-start text-caption underline hover:text-brand"
				onclick={() => (expandido = !expandido)}
			>
				{expandido ? 'ver menos' : 'ver más'}
			</button>
		{/if}
	{/if}

	<!-- Footer: autor + fecha -->
	<footer
		class="mt-4 flex items-center justify-between gap-2 border-t border-ink-200 pt-3 text-caption text-ink-600"
	>
		<span>{posta.author_username || 'Vecino'} · {posta.zone ?? 'Sin zona'}</span>
		<time datetime={posta.created_at}>{formatoFechaSeguro(posta.created_at)}</time>
	</footer>

	<!-- Acciones del autor -->
	{#if esAutor}
		<div class="mt-3 flex justify-end gap-2">
			{#if !posta.resolved}
				<Button variant="secondary" size="sm" loading={resolver.pending} onclick={() => resolver.run()}>
					Resolver
				</Button>
			{/if}
			<Button variant="danger" size="sm" loading={borrador.pending} onclick={handleDelete}>
				Borrar
			</Button>
		</div>
	{/if}
</article>
