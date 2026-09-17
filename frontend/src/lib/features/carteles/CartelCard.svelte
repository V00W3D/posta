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
	 * @prop {Cartel} cartel - Datos del cartel a renderizar.
	 * @prop {() => void} [onchange] - Callback para recargar la lista tras una acción.
	 */

	import { DEV_USER_ID, borrarCartel, resolverCartel, type Cartel } from '$lib/features/carteles/api';
	import { cargarCategorias, labelDe, accentDe } from '$lib/stores/categorias.svelte';
	import { addToast } from '$lib/stores/toast.svelte';
	import { formatDate } from '$lib/utils/format';
	import Badge from '$lib/design-system/primitives/Badge.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import { MapPin } from '@lucide/svelte';

	interface Props {
		/** Datos del cartel a renderizar. */
		cartel: Cartel;
		/** Callback para que el padre recargue la lista tras una acción. */
		onchange?: () => void;
	}

	let { cartel, onchange }: Props = $props();

	/** Solo el autor (dev) ve acciones; la autorización real llega con auth. */
	let esAutor = $derived(cartel.author_id === DEV_USER_ID);
	let actuando = $state(false);
	let showDeleteConfirm = $state(false);

	cargarCategorias();

	let accent = $derived(accentDe(cartel.categoria));

	async function handleResolve() {
		if (actuando) return;
		actuando = true;
		try {
			await resolverCartel(cartel.id);
			addToast('success', 'Cartel resuelto');
			onchange?.();
		} catch (error) {
			addToast('error', error instanceof Error ? error.message : 'Error al resolver');
		} finally {
			actuando = false;
		}
	}

	function confirmDelete() {
		showDeleteConfirm = true;
	}

	async function handleDelete() {
		showDeleteConfirm = false;
		if (actuando) return;
		actuando = true;
		try {
			await borrarCartel(cartel.id);
			addToast('success', 'Cartel borrado');
			onchange?.();
		} catch (error) {
			addToast('error', error instanceof Error ? error.message : 'Error al borrar');
		} finally {
			actuando = false;
		}
	}
</script>

<article
	class="group flex flex-col border border-ink-200 bg-paper-raised px-5 pt-5 pb-4 transition-[border-color] duration-(--transition-base) hover:border-ink-300"
	style="border-top: 2px solid {accent}; border-radius: var(--radius-xs);"
>
	<!-- Header: kicker + mapa -->
	<div class="mb-3 flex items-center justify-between gap-2">
		<Badge color={accent}>
			{labelDe(cartel.categoria)}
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
			<Button variant="secondary" size="sm" loading={actuando} onclick={handleResolve}>
				Resolver
			</Button>
			<Button variant="danger" size="sm" loading={actuando} onclick={confirmDelete}>
				Borrar
			</Button>
		</div>
	{/if}
</article>

<!-- Modal de confirmación de borrado -->
<Modal bind:open={showDeleteConfirm} title="Borrar cartel" onclose={() => (showDeleteConfirm = false)}>
	<p class="mb-4 text-body text-ink-700">
		¿Borrar el cartel «{cartel.titulo}»? Esta acción no se puede deshacer.
	</p>
	<div class="flex justify-end gap-2">
		<Button variant="secondary" size="sm" onclick={() => (showDeleteConfirm = false)}>
			Cancelar
		</Button>
		<Button variant="danger" size="sm" loading={actuando} onclick={handleDelete}>
			Borrar
		</Button>
	</div>
</Modal>
