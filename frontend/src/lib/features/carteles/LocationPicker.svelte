<script lang="ts">
	/**
	 * @component LocationPicker
	 * @description Mapa para seleccionar ubicación: click → marker → verificación
	 *              en vivo contra GET /zona/verificar. Cancela verificaciones
	 *              viejas (AbortController) y distingue error de red de
	 *              "fuera del área".
	 *
	 * @prop {number | null} lat - Latitud seleccionada (bindeable).
	 * @prop {number | null} lng - Longitud seleccionada (bindeable).
	 */

	import { onMount, onDestroy, tick } from 'svelte';
	import 'leaflet/dist/leaflet.css';
	import { zonaApi } from '$lib/features/carteles/api';
	import { ApiError } from '$lib/core/http';
	import {
		createMap,
		loadLeaflet,
		markerIcon,
		type LeafletMouseEvent,
		type Map,
		type Marker
	} from '$lib/features/mapa/leaflet';

	interface Props {
		/** Latitud del punto seleccionado. */
		lat: number | null;
		/** Longitud del punto seleccionado. */
		lng: number | null;
	}

	let { lat = $bindable(null), lng = $bindable(null) }: Props = $props();

	let mapEl = $state<HTMLDivElement | null>(null);
	let map = $state<Map | null>(null);
	let marker = $state<Marker | null>(null);
	let verificationStatus = $state<'idle' | 'loading' | 'inside' | 'outside' | 'error'>('idle');
	let zoneName = $state<string | null>(null);
	let aborter: AbortController | null = null;

	/** Verifica el punto; cancela el vuelo anterior para evitar races. */
	async function verifyPoint(latVal: number, lngVal: number): Promise<void> {
		aborter?.abort();
		aborter = new AbortController();
		const { signal } = aborter;
		verificationStatus = 'loading';
		try {
			const result = await zonaApi.verificar(latVal, lngVal, signal);
			if (signal.aborted) return;
			verificationStatus = result.dentro ? 'inside' : 'outside';
			zoneName = result.zona;
		} catch (e) {
			if (signal.aborted) return;
			// Red ≠ fuera del área: se distingue el fallo técnico.
			verificationStatus = e instanceof ApiError && e.status === 0 ? 'error' : 'outside';
			zoneName = null;
		}
	}

	/** Coloca (o mueve) el marker con el color del estado dado. */
	async function placeMarker(
		L: Awaited<ReturnType<typeof loadLeaflet>>,
		m: Map,
		latVal: number,
		lngVal: number,
		status: 'idle' | 'loading'
	): Promise<void> {
		if (marker) m.removeLayer(marker);
		marker = L.marker([latVal, lngVal], { icon: markerIcon(L, status) }).addTo(m);
	}

	onMount(async () => {
		const L = await loadLeaflet();
		await tick();
		if (!mapEl) return;

		const mapInstance = createMap(L, mapEl);

		mapInstance.on('click', async (e: LeafletMouseEvent) => {
			const clickedLat = e.latlng.lat;
			const clickedLng = e.latlng.lng;

			await placeMarker(L, mapInstance, clickedLat, clickedLng, 'loading');

			lat = clickedLat;
			lng = clickedLng;

			await verifyPoint(clickedLat, clickedLng);

			const color = verificationStatus === 'inside' ? 'inside'
				: verificationStatus === 'outside' ? 'outside'
				: 'loading';
			marker?.setIcon(markerIcon(L, color));
		});

		map = mapInstance;

		if (lat !== null && lng !== null) {
			await placeMarker(L, mapInstance, lat, lng, 'idle');
			verifyPoint(lat, lng);
		}
	});

	onDestroy(() => {
		aborter?.abort();
		map?.remove();
		map = null;
	});

	/** Limpia el marker y las coordenadas. */
	function clearMarker() {
		aborter?.abort();
		if (map && marker) {
			map.removeLayer(marker);
			marker = null;
		}
		lat = null;
		lng = null;
		verificationStatus = 'idle';
		zoneName = null;
	}
</script>

<div class="location-picker">
	<!-- Mapa -->
	<div bind:this={mapEl} class="map-container"></div>

	<!-- Feedback de verificación -->
	{#if lat !== null && lng !== null}
		<div class="mt-2 flex items-center justify-between gap-2">
			<div class="flex items-center gap-2">
				{#if verificationStatus === 'loading'}
					<span class="h-3 w-3 animate-spin rounded-full border-2 border-ink-300 border-t-brand"></span>
					<span class="text-caption text-ink-600">Verificando ubicación…</span>
				{:else if verificationStatus === 'inside'}
					<span class="flex items-center gap-1 text-caption font-medium text-success">
						<span class="text-body-lg">✓</span>
						Dentro del área verificada
						{#if zoneName}
							<span class="text-ink-600">— {zoneName}</span>
						{/if}
					</span>
				{:else if verificationStatus === 'error'}
					<span class="flex items-center gap-1 text-caption font-medium text-warning">
						<span class="text-body-lg">!</span>
						No se pudo verificar — revisá tu conexión
					</span>
				{:else}
					<span class="flex items-center gap-1 text-caption font-medium text-danger">
						<span class="text-body-lg">✕</span>
						Fuera del área verificada
					</span>
				{/if}
			</div>

			<button
				type="button"
				class="cursor-pointer text-caption text-ink-600 transition-colors hover:text-danger"
				onclick={clearMarker}
			>
				Limpiar
			</button>
		</div>

		<!-- Coordenadas como texto técnico -->
		<p class="mt-1 text-caption text-ink-600">
			{lat.toFixed(6)}, {lng.toFixed(6)}
		</p>
	{:else}
		<p class="mt-2 text-caption text-ink-600">
			Hacé click en el mapa para marcar la ubicación del cartel
		</p>
	{/if}
</div>

<style>
	.location-picker :global(.map-container) {
		height: 250px;
		border-radius: var(--radius-sm);
		border: 1px solid var(--color-ink-300);
		overflow: hidden;
	}
</style>
