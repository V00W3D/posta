<script lang="ts">
	/**
	 * @component PostaFlip
	 * @description Papelito del tablero con giro 3D: frente (título+autor+foto
	 *              mini) y dorso (cuerpo, zona, acciones). El giro lo dispara el
	 *              botón "girar" (teclado + aria-pressed); Esc lo vuelve al frente.
	 *              Arrastre por pointer events con throttle al persistir.
	 *
	 * @prop {Posta} posta - Datos de la posta.
	 * @prop {number} x - Posición X en px.
	 * @prop {number} y - Posición Y en px.
	 * @prop {(id: string, x: number, y: number) => void} onmover - Al soltar el arrastre.
	 * @prop {() => void} [onchange] - Tras resolver/borrar/reservar.
	 */

	import { postasApi } from '$lib/features/postas/api';
	import type { Posta } from '$lib/domain/posta';
	import { precioMoneda, formatearPrecio } from '$lib/domain/posta';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { session } from '$lib/stores/session.svelte';
	import { createAction } from '$lib/core/async.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { formatoFechaSeguro, haceRelativo } from '$lib/utils/format';
	import { acotar } from '$lib/features/postas/tablero';
	import { deslizarSinSolape } from '$lib/features/postas/tablero';
	import { avatarColor } from '$lib/features/postas/papel';
	import Badge from '$lib/design-system/primitives/Badge.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ZonaBadge from '$lib/features/postas/ZonaBadge.svelte';
	import LugarPapelito from '$lib/features/postas/LugarPapelito.svelte';
	import { urlMapaEmbed } from '$lib/features/postas/mapa';
	import PostaPapel from '$lib/features/postas/PostaPapel.svelte';

	interface Props {
		posta: Posta;
		x: number;
		y: number;
		onmover: (id: string, x: number, y: number) => void;
		onchange?: () => void;
		/** Rects de los papeles hermanos para deslizar sin solapar (AABB). */
		hermanos?: { x: number; y: number; w: number; h: number }[];
	}

	let { posta, x, y, onmover, onchange, hermanos = [] }: Props = $props();

	/** Cara visible: false = frente, true = dorso. */
	let girada = $state(false);
	let esAutor = $derived(session.esAutor(posta.author_id));
	// Solo el autor mueve la suya (el backend da 403 al resto).
	let movible = $derived(session.autenticado && session.esAutor(posta.author_id));
	let accent = $derived(categorias.acentoDe(posta.categoria));
	let pm = $derived(precioMoneda(posta.items ?? []));
	let avatarBg = $derived(avatarColor(posta.author_username || 'V'));
	let relativo = $derived(haceRelativo(posta.created_at));
	let conLugar = $derived(
		posta.lat !== null && posta.lng !== null && urlMapaEmbed(posta.lat, posta.lng) !== null
	);

	// Arrastre con pointer events (sin dependencias).
	let px = $state(x);
	let py = $state(y);
	let arrastrando = $state(false);
	let dx = 0;
	let dy = 0;
	let nodo: HTMLDivElement | null = null;

	$effect(() => {
		px = x;
		py = y;
	});

	function onpointerdown(e: PointerEvent) {
		if (!movible) return;
		if ((e.target as HTMLElement).closest('button, a')) return;
		arrastrando = true;
		dx = e.clientX - px;
		dy = e.clientY - py;
		nodo?.setPointerCapture(e.pointerId);
	}

	// Desliza sin solapar: colisión AABB contra hermanos (alto medido o 300).
	function sinSolape(nx: number, ny: number): { x: number; y: number } {
		return deslizarSinSolape(nx, ny, 320, nodo?.offsetHeight || 300, hermanos);
	}

	function onpointermove(e: PointerEvent) {
		if (!arrastrando || !movible) return;
		const p = sinSolape(e.clientX - dx, e.clientY - dy);
		px = acotar(p.x);
		py = acotar(p.y);
	}

	function onpointerup() {
		if (!arrastrando) return;
		arrastrando = false;
		onmover(posta.id, px, py);
	}

	function ontecla(e: KeyboardEvent) {
		if (e.key === 'Escape' && girada) girada = false;
	}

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
	const reservar = createAction(() => postasApi.reservar(posta.id), {
		ok: 'Posta reservada por 24 h',
		fallback: 'No se pudo reservar',
		onDone: () => onchange?.()
	});

	async function handleDelete() {
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Borrar posta',
				message: `¿Borrar «${posta.titulo}»? Esta acción no se puede deshacer.`,
				okLabel: 'Borrar',
				danger: true
			});
		} catch {
			return;
		}
		if (ok) borrador.run();
	}
</script>

<div
	bind:this={nodo}
	class="absolute w-80 touch-none papel-drag"
	class:arrastrando
	class:girada
	style="left: {px}px; top: {py}px; {movible ? 'cursor: grab;' : 'cursor: default;'}"
	role="group"
	aria-label="Papelito {posta.titulo}"
	title={movible ? undefined : 'Solo su autor puede moverla'}
	onpointerdown={movible ? onpointerdown : undefined}
	onpointermove={movible ? onpointermove : undefined}
	onpointerup={movible ? onpointerup : undefined}
	onkeydown={ontecla}
>
	<PostaPapel id={posta.id} estilo={posta.estilo} pin={accent} categoria={posta.categoria}>
		<div class="flip" class:girada>
			<!-- Frente: título + autor + foto mini -->
			<div class="cara frente border border-ink-200 p-4" style="border-top: 2px solid {accent};">
				<p class="flex items-center gap-2 text-caption text-ink-600">
					<span
						class="avatar-inicial flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold text-white"
						style="background: {avatarBg}"
						aria-hidden="true">{(posta.author_username || 'V')[0]?.toUpperCase()}</span
					>
					<span class="truncate">{posta.author_username || 'Vecino'}</span>
				</p>
				<h3 class="font-display mt-2 text-body-lg leading-snug font-semibold text-ink-900">
					{posta.titulo}
				</h3>
				{#if pm}
					<p class="etiqueta-precio mt-2 inline-block text-body font-bold text-ink-900">{formatearPrecio(pm.precio, pm.moneda)}</p>
				{/if}
				<p class="mt-1 flex items-center gap-1 text-caption text-ink-600">
					<ZonaBadge zone={posta.zone} />
				</p>
				{#if posta.foto}
					<img
						src={posta.foto}
						alt=""
						loading="lazy"
						width="48"
						height="48"
						class="mt-2 h-12 w-12 border border-ink-200 object-cover"
					/>
				{/if}
				{#if conLugar}
					<LugarPapelito mini lat={posta.lat} lng={posta.lng} titulo={posta.titulo} />
				{/if}
				<button
					type="button"
					class="mt-3 cursor-pointer text-caption underline hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
					aria-pressed={girada}
					aria-label="Girar papelito {posta.titulo}"
					onclick={() => (girada = !girada)}
				>
					girar
				</button>
			</div>
			<!-- Dorso: cuerpo, detalles, zona, acciones -->
			<div class="cara dorso border border-ink-200 p-4" style="border-top: 2px solid {accent};">
				{#if pm}
					<p class="text-body font-semibold text-ink-900">{formatearPrecio(pm.precio, pm.moneda)}</p>
				{/if}
				{#if posta.cuerpo}
					<p class="mt-1 max-h-28 overflow-auto text-body leading-relaxed text-ink-700">{posta.cuerpo}</p>
				{/if}
				<p class="mt-2 flex items-center gap-1 text-caption text-ink-600">
					<ZonaBadge zone={posta.zone} />
					<span>· {relativo} <span class="sr-only">({formatoFechaSeguro(posta.created_at)})</span></span>
				</p>
				<div class="mt-2 flex flex-wrap gap-1">
					<Badge color={accent}>{categorias.etiquetaDe(posta.categoria)}</Badge>
					{#if posta.resolved}<Badge color="var(--color-success)">Resuelta</Badge>{/if}
					{#if posta.reservada}<Badge color="var(--color-caution)">Reservada</Badge>{/if}
				</div>
				{#if girada && conLugar}
					<LugarPapelito lat={posta.lat} lng={posta.lng} titulo={posta.titulo} />
				{/if}
				<div class="mt-3 flex flex-wrap gap-2">
					<button
						type="button"
						class="cursor-pointer text-caption underline hover:text-brand focus-visible:outline-2 focus-visible:outline-brand"
						aria-pressed={girada}
						aria-label="Volver al frente de {posta.titulo}"
						onclick={() => (girada = false)}
					>
						volver
					</button>
					{#if esAutor && !posta.resolved}
						<Button variant="secondary" size="sm" loading={resolver.pending} onclick={() => resolver.run()}>
							Resolver
						</Button>
						<Button variant="danger" size="sm" loading={borrador.pending} onclick={handleDelete}>
							Borrar
						</Button>
					{/if}
					{#if session.autenticado && !esAutor && posta.categoria === 'venta_oferta' && !posta.resolved && !posta.reservada}
						<Button variant="brand" size="sm" loading={reservar.pending} onclick={() => reservar.run()}>
							Reservar
						</Button>
					{/if}
				</div>
				<a href="/postas/{posta.id}" class="mt-2 inline-block text-caption underline hover:text-brand">
					ver detalle
				</a>
			</div>
		</div>
	</PostaPapel>
</div>

<style>
	.flip {
		position: relative;
		transform-style: preserve-3d;
		transition: transform 600ms ease;
	}
	.flip.girada {
		transform: rotateY(180deg);
	}
	.cara {
		backface-visibility: hidden;
		-webkit-backface-visibility: hidden;
		background: transparent;
	}
	.dorso {
		position: absolute;
		inset: 0;
		transform: rotateY(180deg);
		overflow: auto;
	}
	/* Etiqueta de remate: precio grande con borde grueso y leve giro. */	.etiqueta-precio {
		border: 2px solid currentColor;
		border-radius: 3px;
		padding: 0.1rem 0.5rem;
		transform: rotate(-1.5deg);
		font-size: 1.15rem;
	}
	/* Sello chico "zona" estilo estampilla: borde punteado y leve giro. */
	.sello-zona {
		border: 1.5px dashed currentColor;
		border-radius: 3px;
		padding: 0.05rem 0.45rem;
		transform: rotate(2deg);
		font-size: 0.8rem;
	}
	/* Drag: papel levantado con sombra honda + leve escala. */
	.papel-drag {
		transition:
			left 220ms var(--ease-out),
			top 220ms var(--ease-out),
			filter var(--duration-base) var(--ease-out),
			transform var(--duration-base) var(--ease-out);
	}
	.papel-drag.arrastrando {
		z-index: 20;
		transform: scale(1.03);
		transition:
			filter var(--duration-base) var(--ease-out),
			transform var(--duration-base) var(--ease-out);
		filter: drop-shadow(0 22px 28px rgb(23 23 26 / 0.4));
	}
	/* Sombra durante el giro: en el wrapper externo (un filter sobre
	   .flip aplanaría el preserve-3d y rompería el backface-visibility). */
	.papel-drag.girada {
		filter: drop-shadow(0 12px 20px rgb(23 23 26 / 0.3));
	}
	@media (prefers-reduced-motion: reduce) {
		.flip {
			transition: none;
		}
		.papel-drag {
			transition: none;
		}
		.papel-drag.arrastrando {
			transform: none;
		}
	}
</style>
