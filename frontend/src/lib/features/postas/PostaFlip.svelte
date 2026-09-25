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
	import { formatoFechaSeguro } from '$lib/utils/format';
	import { acotar } from '$lib/features/postas/tablero';
	import Badge from '$lib/design-system/primitives/Badge.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ZonaBadge from '$lib/features/postas/ZonaBadge.svelte';
	import PostaPapel from '$lib/features/postas/PostaPapel.svelte';

	interface Props {
		posta: Posta;
		x: number;
		y: number;
		onmover: (id: string, x: number, y: number) => void;
		onchange?: () => void;
	}

	let { posta, x, y, onmover, onchange }: Props = $props();

	/** Cara visible: false = frente, true = dorso. */
	let girada = $state(false);
	let esAutor = $derived(session.esAutor(posta.author_id));
	let accent = $derived(categorias.acentoDe(posta.categoria));
	let pm = $derived(precioMoneda(posta.items ?? []));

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
		if ((e.target as HTMLElement).closest('button, a')) return;
		arrastrando = true;
		dx = e.clientX - px;
		dy = e.clientY - py;
		nodo?.setPointerCapture(e.pointerId);
	}

	function onpointermove(e: PointerEvent) {
		if (!arrastrando) return;
		px = acotar(e.clientX - dx);
		py = acotar(e.clientY - dy);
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
	class="absolute w-80 touch-none"
	style="left: {px}px; top: {py}px;"
	role="group"
	aria-label="Papelito {posta.titulo}"
	onpointerdown={onpointerdown}
	onpointermove={onpointermove}
	onpointerup={onpointerup}
	onkeydown={ontecla}
>
	<PostaPapel id={posta.id} estilo={posta.estilo} pin={accent}>
		<div class="flip" class:girada>
			<!-- Frente: título + autor + foto mini -->
			<div class="cara frente border border-ink-200 p-4" style="border-top: 2px solid {accent};">
				<p class="flex items-center gap-2 text-caption text-ink-600">
					<span
						class="flex h-6 w-6 items-center justify-center text-xs font-semibold text-on-brand"
						style="background: {accent}"
						aria-hidden="true">{(posta.author_username || 'V')[0]?.toUpperCase()}</span
					>
					<span class="truncate">{posta.author_username || 'Vecino'}</span>
				</p>
				<h3 class="font-display mt-2 text-body-lg leading-snug font-semibold text-ink-900">
					{posta.titulo}
				</h3>
				{#if pm}
					<p class="mt-1 text-body font-semibold text-ink-900">{formatearPrecio(pm.precio, pm.moneda)}</p>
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
					<span>· {formatoFechaSeguro(posta.created_at)}</span>
				</p>
				<div class="mt-2 flex flex-wrap gap-1">
					<Badge color={accent}>{categorias.etiquetaDe(posta.categoria)}</Badge>
					{#if posta.resolved}<Badge color="var(--color-success)">Resuelta</Badge>{/if}
					{#if posta.reservada}<Badge color="var(--color-caution)">Reservada</Badge>{/if}
				</div>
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
	@media (prefers-reduced-motion: reduce) {
		.flip {
			transition: none;
		}
	}
</style>
