<script lang="ts">
	/**
	 * @component CartelCard
	 * @description Tarjeta de cartel con estética de anuncio clasificado de
	 *              diario: kicker de categoría, tipografía display para el
	 *              título, hairline en vez de sombra, y una elevación de
	 *              1px al pasar el mouse (nunca box-shadow difusa) —
	 *              deliberadamente distinto de la "card" con sombra flotante
	 *              típica de cualquier app genérica.
	 *
	 *              Acciones con pending propio cada una (resolver y borrar
	 *              nunca comparten spinner) y confirmación global.
	 *
	 * @prop {Cartel} cartel - Datos del cartel a renderizar.
	 * @prop {() => void} [onchange] - Callback para recargar la lista tras una acción.
	 */

	import { cartelesApi } from '$lib/features/carteles/api';
	import type { Cartel } from '$lib/domain/cartel';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { createAction } from '$lib/core/async.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { formatDate } from '$lib/utils/format';
	import Badge from '$lib/design-system/primitives/Badge.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import { MapPin } from '@lucide/svelte';

	interface Props {
		/** Datos del cartel a renderizar. */
		cartel: Cartel;
		/** Callback para que el padre recargue la lista tras una acción. */
		onchange?: () => void;
	}

	let { cartel, onchange }: Props = $props();

	/** Solo el autor ve acciones; la autorización real llega con auth. */
	let esAutor = $derived(session.esAutor(cartel.author_id));
	let accent = $derived(categorias.accentDe(cartel.categoria));

	const resolver = createAction(() => cartelesApi.resolver(cartel.id), {
		ok: 'Cartel resuelto',
		fallback: 'Error al resolver',
		onDone: () => onchange?.()
	});

	const borrador = createAction(() => cartelesApi.borrar(cartel.id), {
		ok: 'Cartel borrado',
		fallback: 'Error al borrar',
		onDone: () => onchange?.()
	});

	async function handleDelete() {
		const ok = await confirmDialog.request({
			title: 'Borrar cartel',
			message: `¿Borrar el cartel «${cartel.titulo}»? Esta acción no se puede deshacer.`,
			okLabel: 'Borrar',
			danger: true
		});
		if (ok) borrador.run();
	}
</script>

<article
	class="group flex flex-col border border-ink-200 bg-paper-raised px-5 pt-5 pb-4 transition-[border-color] duration-(--transition-base) hover:border-ink-300"
	style="border-top: 2px solid {accent}; border-radius: var(--radius-xs);"
>
	<!-- Header: kicker + mapa -->
	<div class="mb-3 flex items-center justify-between gap-2">
		<Badge color={accent}>
			{categorias.labelDe(cartel.categoria)}
		</Badge>
		{#if cartel.lat !== null && cartel.lng !== null}
			<a
				class="flex items-center gap-1 text-caption text-ink-600 transition-colors hover:text-ink-900"
				href="https://www.google.com/maps/search/?api=1&query={cartel.lat},{cartel.lng}"
				target="_blank"
				rel="noreferrer"
			>
				<MapPin size={13} />
				<span>ver en mapa</span>
			</a>
		{/if}
	</div>

	<!-- Título + cuerpo -->
	<h3 class="font-display text-body-lg leading-snug font-semibold text-ink-900">
		{cartel.titulo}
	</h3>
	{#if cartel.cuerpo}
		<p class="mt-2 line-clamp-3 text-body leading-relaxed text-ink-700">{cartel.cuerpo}</p>
	{/if}

	<!-- Footer: autor + fecha -->
	<footer
		class="mt-4 flex items-center justify-between gap-2 border-t border-ink-200 pt-3 text-caption text-ink-600"
	>
		<span>{cartel.author_username} · {cartel.zone ?? 'Sin zona'}</span>
		<time datetime={cartel.created_at}>{formatDate(cartel.created_at)}</time>
	</footer>

	<!-- Acciones del autor -->
	{#if esAutor}
		<div class="mt-3 flex justify-end gap-2">
			<Button variant="secondary" size="sm" loading={resolver.pending} onclick={() => resolver.run()}>
				Resolver
			</Button>
			<Button variant="danger" size="sm" loading={borrador.pending} onclick={handleDelete}>
				Borrar
			</Button>
		</div>
	{/if}
</article>
