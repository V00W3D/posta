<script lang="ts">
	/**
	 * @component LocationPicker
	 * @description Mapa interactivo para seleccionar ubicación de un cartel.
	 *              El usuario hace click para marcar un punto, y el componente
	 *              verifica en vivo contra GET /zona/verificar si el punto cae
	 *              dentro del área verificada de Posta (San Miguel de Tucumán).
	 *
	 *              Reemplaza los inputs numéricos de lat/lng con una experiencia
	 *              visual: click en el mapa → marker → feedback inmediato.
	 *
	 * @prop {number | null} lat - Latitud seleccionada (bindeable).
	 * @prop {number | null} lng - Longitud seleccionada (bindeable).
	 */

	import { onMount, onDestroy } from 'svelte';
	import { verificarZona } from '$lib/features/carteles/api';

	interface Props {
		/** Latitud del punto seleccionado. */
		lat: number | null;
		/** Longitud del punto seleccionado. */
		lng: number | null;
	}

	let { lat = $bindable(null), lng = $bindable(null) }: Props = $props();

	/** Centro del mapa: San Miguel de Tucumán. */
	const CENTER: [number, number] = [-26.8308, -65.2053];
	const DEFAULT_ZOOM = 13;

	let mapEl = $state<HTMLDivElement | null>(null);
	let map: unknown = $state(null);
	let marker: unknown = $state(null);
	let verificationStatus = $state<'idle' | 'loading' | 'inside' | 'outside'>('idle');
	let zoneName = $state<string | null>(null);
	let leafletLoaded = $state(false);

	/** Carga Leaflet dinámicamente (solo en browser, evita SSR issues). */
	async function loadLeaflet(): Promise<void> {
		if (typeof window === 'undefined') return;
		const L = await import('leaflet');

		// Importar CSS de Leaflet dinámicamente
		if (!document.querySelector('link[href*="leaflet"]')) {
			const link = document.createElement('link');
			link.rel = 'stylesheet';
			link.href = `https://unpkg.com/leaflet@1.9.4/dist/leaflet.css`;
			document.head.appendChild(link);
		}

		return L.default as unknown as Promise<void>;
	}

	/**
	 * Verifica el punto contra el backend y actualiza el estado visual.
	 */
	async function verifyPoint(latVal: number, lngVal: number): Promise<void> {
		verificationStatus = 'loading';
		try {
			const result = await verificarZona(latVal, lngVal);
			verificationStatus = result.dentro ? 'inside' : 'outside';
			zoneName = result.zona;
		} catch {
			verificationStatus = 'outside';
			zoneName = null;
		}
	}

	/** Color del marker según verificación. */
	const markerColors = {
		idle: '#C1622B',
		loading: '#55565C',
		inside: '#5F7A52',
		outside: '#B4432A'
	};

	onMount(async () => {
		const L = (await import('leaflet')).default;
		leafletLoaded = true;

		// Esperar a que el DOM esté listo
		await tick();

		if (!mapEl) return;

		const mapInstance = L.map(mapEl, {
			center: CENTER,
			zoom: DEFAULT_ZOOM,
			attributionControl: false
		});

		// Tiles de OpenStreetMap
		L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
			maxZoom: 19
		}).addTo(mapInstance);

		// Click en el mapa → colocar marker + verificar
		mapInstance.on('click', async (e: { latlng: { lat: number; lng: number } }) => {
			const clickedLat = e.latlng.lat;
			const clickedLng = e.latlng.lng;

			// Remover marker anterior
			if (marker) {
				mapInstance.removeLayer(marker as never);
			}

			// Crear marker con color según verificación (empieza en loading)
			const icon = L.divIcon({
				className: 'location-picker-marker',
				html: `<div style="width:16px;height:16px;border-radius:50%;background:${markerColors.loading};border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>`,
				iconSize: [16, 16],
				iconAnchor: [8, 8]
			});

			marker = L.marker([clickedLat, clickedLng], { icon }).addTo(mapInstance);

			// Actualizar state
			lat = clickedLat;
			lng = clickedLng;

			// Verificar contra backend
			await verifyPoint(clickedLat, clickedLng);

			// Actualizar color del marker
			const verifiedIcon = L.divIcon({
				className: 'location-picker-marker',
				html: `<div style="width:16px;height:16px;border-radius:50%;background:${markerColors[verificationStatus]};border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>`,
				iconSize: [16, 16],
				iconAnchor: [8, 8]
			});
			(marker as { setIcon: (icon: unknown) => void }).setIcon(verifiedIcon);
		});

		map = mapInstance;

		// Si ya hay lat/lng, colocar marker existente
		if (lat !== null && lng !== null) {
			const icon = L.divIcon({
				className: 'location-picker-marker',
				html: `<div style="width:16px;height:16px;border-radius:50%;background:${markerColors.idle};border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,0.3);"></div>`,
				iconSize: [16, 16],
				iconAnchor: [8, 8]
			});
			marker = L.marker([lat, lng], { icon }).addTo(mapInstance);
			verifyPoint(lat, lng);
		}
	});

	/** Ticker mínimo para esperar el DOM. */
	function tick(): Promise<void> {
		return new Promise((resolve) => setTimeout(resolve, 0));
	}

	onDestroy(() => {
		if (map) {
			(map as { remove: () => void }).remove();
			map = null;
		}
	});

	/** Limpia el marker y las coordenadas. */
	function clearMarker() {
		if (map && marker) {
			(map as { removeLayer: (layer: unknown) => void }).removeLayer(marker as never);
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
				{:else}
					<span class="flex items-center gap-1 text-caption font-medium text-danger">
						<span class="text-body-lg">✕</span>
						Fuera del área verificada
					</span>
				{/if}
			</div>

			<button
				type="button"
				class="text-caption text-ink-600 hover:text-danger transition-colors cursor-pointer"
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
