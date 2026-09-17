<script lang="ts">
	// TYPE: Functional
	// ROLE: Tarjeta de cartel — mapea el JSON de CartelOut directo a la UI.
	// RESPONSIBILITY: Mostrar un Cartel y, cuando el autor es el usuario actual,
	//                 exponer acciones de resolver y borrar (dev: DEV_USER_ID;
	//                 con auth real se reemplaza la comparación por el token).
	// MAIN OPERATION: render del cartel + onchange() al resolver/borrar.

	import { onMount } from 'svelte';
	import { DEV_USER_ID, borrarCartel, resolverCartel, type Cartel } from '$lib/features/carteles/api';
	import { cargarCategorias, labelDe, accentDe } from '$lib/stores/categorias.svelte';

	interface Props {
		cartel: Cartel;
		/** Callback para que el padre recargue la lista tras una acción. */
		onchange?: () => void;
	}

	let { cartel, onchange }: Props = $props();

	// Solo el autor (dev) ve acciones; la autorización real llega con auth.
	let esAutor = $derived(cartel.author_id === DEV_USER_ID);
	let actuando = $state(false);

	onMount(() => { cargarCategorias(); });

	function formatDate(iso: string): string {
		return new Date(iso).toLocaleDateString('es-AR');
	}

	async function handleResolve() {
		if (actuando) return;
		actuando = true;
		try {
			await resolverCartel(cartel.id);
			onchange?.();
		} catch (error) {
			window.alert(error instanceof Error ? error.message : 'Error al resolver');
		} finally {
			actuando = false;
		}
	}

	async function handleDelete() {
		if (actuando) return;
		if (!window.confirm(`¿Borrar el cartel «${cartel.titulo}»?`)) return;
		actuando = true;
		try {
			await borrarCartel(cartel.id);
			onchange?.();
		} catch (error) {
			window.alert(error instanceof Error ? error.message : 'Error al borrar');
		} finally {
			actuando = false;
		}
	}
</script>

<article class="flex flex-col rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
	<div class="mb-2 flex items-center justify-between gap-2">
		<span class="rounded-full px-2 py-0.5 text-xs font-medium" style="background-color: {accentDe(cartel.categoria)}20; color: {accentDe(cartel.categoria)}">
			{labelDe(cartel.categoria)}
		</span>
		{#if cartel.lat !== null && cartel.lng !== null}
			<!-- Ver en mapa: web usa Google Maps; en Tauri se reemplazará por WebviewWindow. -->
			<a
				class="text-xs text-gray-400 hover:text-green-700"
				href="https://www.google.com/maps/search/?api=1&query={cartel.lat},{cartel.lng}"
				target="_blank"
				rel="noreferrer"
			>
				📍 ver en mapa
			</a>
		{/if}
	</div>
	<h3 class="text-base font-semibold text-gray-900">{cartel.titulo}</h3>
	{#if cartel.cuerpo}
		<p class="mt-1 line-clamp-3 text-sm text-gray-600">{cartel.cuerpo}</p>
	{/if}
	<footer class="mt-3 flex items-center justify-between gap-2 text-xs text-gray-400">
		<span>{cartel.author_username} · {cartel.zone ?? 'Sin zona'}</span>
		<span>{formatDate(cartel.created_at)}</span>
	</footer>

	{#if esAutor}
		<div class="mt-3 flex justify-end gap-2 border-t border-gray-100 pt-2">
			<button
				class="rounded-md border border-green-700 px-3 py-1 text-xs font-medium text-green-700 hover:bg-green-50"
				disabled={actuando}
				onclick={handleResolve}
			>
				{actuando ? '…' : 'Resolver'}
			</button>
			<button
				class="rounded-md border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
				disabled={actuando}
				onclick={handleDelete}
			>
				{actuando ? '…' : 'Borrar'}
			</button>
		</div>
	{/if}
</article>