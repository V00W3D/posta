<script lang="ts">
	/**
	 * @component CartelCard
	 * @description Tarjeta de cartel — renderiza un Cartel del backend con
	 *              badge de categoría (color accent), acciones de resolver/borrar
	 *              para el autor, y enlace al mapa. Usa primitives del design system.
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

	// Cargar catálogo de categorías al montar
	cargarCategorias();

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

<article class="flex flex-col rounded-[var(--radius-md)] border border-ink-300 bg-paper-raised p-4 shadow-sm">
	<!-- Header: badge + mapa -->
	<div class="mb-2 flex items-center justify-between gap-2">
		<Badge color={accentDe(cartel.categoria)}>
			{labelDe(cartel.categoria)}
		</Badge>
		{#if cartel.lat !== null && cartel.lng !== null}
			<a
				class="flex items-center gap-1 text-caption text-ink-600 hover:text-brand transition-colors"
				href="https://www.google.com/maps/search/?api=1&query={cartel.lat},{cartel.lng}"
				target="_blank"
				rel="noreferrer"
			>
				<MapPin size={14} />
				<span>ver en mapa</span>
			</a>
		{/if}
	</div>

	<!-- Título + cuerpo -->
	<h3 class="font-display text-body-lg font-semibold text-ink-900">{cartel.titulo}</h3>
	{#if cartel.cuerpo}
		<p class="mt-1 line-clamp-3 text-body text-ink-600">{cartel.cuerpo}</p>
	{/if}

	<!-- Footer: autor + fecha -->
	<footer class="mt-3 flex items-center justify-between gap-2 text-caption text-ink-600">
		<span>{cartel.author_username} · {cartel.zone ?? 'Sin zona'}</span>
		<span>{formatDate(cartel.created_at)}</span>
	</footer>

	<!-- Acciones del autor -->
	{#if esAutor}
		<div class="mt-3 flex justify-end gap-2 border-t border-ink-300 pt-2">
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
<Modal bind:open={showDeleteConfirm} title="Borrar cartel" onclose={() => showDeleteConfirm = false}>
	<p class="mb-4 text-body text-ink-600">
		¿Borrar el cartel «{cartel.titulo}»? Esta acción no se puede deshacer.
	</p>
	<div class="flex justify-end gap-2">
		<Button variant="secondary" size="sm" onclick={() => showDeleteConfirm = false}>
			Cancelar
		</Button>
		<Button variant="danger" size="sm" loading={actuando} onclick={handleDelete}>
			Borrar
		</Button>
	</div>
</Modal>
