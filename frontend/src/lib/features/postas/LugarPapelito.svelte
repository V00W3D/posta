<script lang="ts">
	/**
	 * @component LugarPapelito
	 * @description Papelito chico "pegado" (cinta, rotación leve) con mini-mapa
	 *              interactivo embebido de Google Maps (iframe gratuito sin API
	 *              key). Solo se renderiza si hay lat+lng válidos; sin
	 *              ubicación no muestra nada. Incluye link "Abrir en Google Maps".
	 *
	 * @prop {number | null} lat - Latitud (-90..90, null = sin ubicación).
	 * @prop {number | null} lng - Longitud (-180..180, null = sin ubicación).
	 * @prop {string} titulo - Título de la posta (para el title del iframe).
	 */

	import { urlMapaEmbed, urlGoogleMaps } from '$lib/features/postas/mapa';

	interface Props {
		/** Latitud o null si la posta no tiene punto. */
		lat: number | null;
		/** Longitud o null si la posta no tiene punto. */
		lng: number | null;
		/** Título de la posta (accesibilidad del iframe). */
		titulo: string;
		/** Versión mini para el frente (default: false). */
		mini?: boolean;
	}

	let { lat, lng, titulo, mini = false }: Props = $props();

	let embed = $derived(lat !== null && lng !== null ? urlMapaEmbed(lat, lng) : null);
	let externa = $derived(lat !== null && lng !== null ? urlGoogleMaps(lat, lng) : null);
</script>

{#if embed && externa}
	<figure class="lugar" class:mini aria-label="Ubicación de {titulo}">
		<span class="cinta" aria-hidden="true"></span>
		<iframe
			src={embed}
			title="Mini-mapa de {titulo}"
			loading="lazy"
			width="100%"
			height={mini ? 90 : 140}
			referrerpolicy="no-referrer"
			sandbox="allow-scripts allow-same-origin"
			tabindex="-1"
			aria-hidden={mini ? 'true' : undefined}
		></iframe>
		{#if mini}
			<a
				href={externa}
				target="_blank"
				rel="noopener"
				class="tapa"
				aria-label="Abrir ubicación de {titulo} en Google Maps (nueva pestaña)"
			></a>
		{:else}
			<figcaption>
				<a
					href={externa}
					target="_blank"
					rel="noopener"
					class="cursor-pointer text-caption underline hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
					aria-label="Abrir ubicación de {titulo} en Google Maps (nueva pestaña)"
				>
					Abrir en Google Maps
				</a>
			</figcaption>
		{/if}
	</figure>
{/if}

<style>
	.lugar {
		position: relative;
		margin-top: 0.5rem;
		padding: 0.5rem 0.5rem 0.4rem;
		background: var(--color-paper, #fffdf5);
		border: 1px solid var(--color-ink-200);
		transform: rotate(-1deg);
		box-shadow: 0 2px 6px rgb(23 23 26 / 0.18);
	}
	.cinta {
		position: absolute;
		top: -9px;
		left: 50%;
		width: 64px;
		height: 18px;
		transform: translateX(-50%) rotate(-3deg);
		opacity: 0.82;
		background: color-mix(in srgb, var(--color-brand) 45%, transparent);
		box-shadow: 0 1px 3px rgb(23 23 26 / 0.3);
		clip-path: polygon(2% 0, 98% 4%, 100% 96%, 0 100%);
	}
	.lugar iframe {
		display: block;
		border: 0;
	}
	.lugar.mini {
		cursor: pointer;
	}
	.lugar.mini iframe {
		pointer-events: none;
	}
	/* Link estirado sobre el mini-mapa: todo click abre Google Maps. */
	.lugar .tapa {
		position: absolute;
		inset: 0;
	}
	.lugar .tapa:focus-visible {
		outline: 2px solid var(--color-brand);
		outline-offset: 2px;
	}
	@media (prefers-reduced-motion: reduce) {
		.lugar {
			transform: none;
		}
	}
</style>
