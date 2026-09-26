<script lang="ts">
	/**
	 * @component PostaFlip
	 * @description Papelito del tablero con giro 3D: frente (título+autor+foto
	 *              mini) y dorso (cuerpo, zona). Click simple abre el detalle
	 *              en modal grande; click derecho o tecla "v" voltea el papel;
	 *              mantener 350 ms lo levanta para arrastrar (solo autor).
	 *              Al soltar persiste con regla anti-tapar (franja visible).
	 *
	 * @prop {Posta} posta - Datos de la posta.
	 * @prop {number} x - Posición X en px.
	 * @prop {number} y - Posición Y en px.
	 * @prop {number} [z] - Orden local (último tocado arriba, sin persistir).
	 * @prop {(id: string, x: number, y: number) => void} onmover - Al soltar el arrastre.
	 * @prop {boolean} [fantasma] - Atenuado por filtro/búsqueda (sigue interactivo).
	 * @prop {boolean} [resalta] - Coincide con la búsqueda (halo de resaltado).
	 * @prop {(id: string) => void} [onfrente] - Traer al frente (z local).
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
	import { encajarGrid } from '$lib/features/postas/tablero';
	import { avatarColor } from '$lib/features/postas/papel';
	import Badge from '$lib/design-system/primitives/Badge.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import ZonaBadge from '$lib/features/postas/ZonaBadge.svelte';
	import LugarPapelito from '$lib/features/postas/LugarPapelito.svelte';
	import PostaDetalles from '$lib/features/postas/PostaDetalles.svelte';
	import { urlMapaEmbed } from '$lib/features/postas/mapa';
	import PostaPapel from '$lib/features/postas/PostaPapel.svelte';
	import { Pin } from '@lucide/svelte';

	interface Props {
		posta: Posta;
		x: number;
		y: number;
		z?: number;
		/** Hay 2+ papeles encima: se dibuja fajo (bordes múltiples). */
		fajo?: boolean;
		/** Lo mueve un vecino por el WS: halo sutil de manos ajenas. */
		ajena?: boolean;
		/** Atenuado por filtro/búsqueda: solo visual, sigue interactivo. */
		fantasma?: boolean;
		/** Coincide con la búsqueda: halo de resaltado. */
		resalta?: boolean;
		onmover: (id: string, x: number, y: number) => void;
		onfrente?: (id: string) => void;
		onchange?: () => void;
		hermanos?: { x: number; y: number; w: number; h: number }[];
		/** Avisa arrastre activo para que la pila lo ponga arriba temporal. */
		onarrastre?: (id: string, activo: boolean, h: number) => void;
		/** Es la de arriba de una pila: lleva alfiler clavado. */
		alfiler?: boolean;
		ancho?: number;
	}

	let { posta, x, y, z = 0, fajo = false, ajena = false, fantasma = false, resalta = false, onmover, onfrente, onchange, hermanos = [], onarrastre, alfiler = false, ancho = 320 }: Props = $props();

	/** Cara visible: false = frente, true = dorso. */
	let girada = $state(false);
	/** Modal grande con el detalle. */
	let detalleAbierto = $state(false);
	let esAutor = $derived(session.esAutor(posta.author_id));
	let movible = $derived(session.autenticado && session.esAutor(posta.author_id));
	let accent = $derived(categorias.acentoDe(posta.categoria));
	let pm = $derived(precioMoneda(posta.items ?? []));
	let avatarBg = $derived(avatarColor(posta.author_username || 'V'));
	let relativo = $derived(haceRelativo(posta.created_at));
	let conLugar = $derived(
		posta.lat !== null && posta.lng !== null && urlMapaEmbed(posta.lat, posta.lng) !== null
	);

	let px = $state(0);
	let py = $state(0);
	let arrastrando = $state(false);
	let dx = 0;
	let dy = 0;
	let nodo: HTMLDivElement | null = null;
	let timer: ReturnType<typeof setTimeout> | null = null;
	let inicioX = 0;
	let inicioY = 0;
	let inicioT = 0;
	let movio = false;

	$effect(() => {
		const nx = x;
		const ny = y;
		if (!arrastrando) {
			px = nx;
			py = ny;
		}
	});

	// Propósito: distingue click (<6px y <400ms) de arrastre con espera de
	// 350 ms para "levantar" el papel; si falla, el papel no se mueve.
	function onpointerdown(e: PointerEvent) {
		// En táctil el botón no distingue: solo el mouse filtra por botón.
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		if ((e.target as HTMLElement).closest('button, a')) return;
		onfrente?.(posta.id);
		inicioX = e.clientX;
		inicioY = e.clientY;
		inicioT = Date.now();
		movio = false;
		if (!movible) return;
		dx = e.clientX - px;
		dy = e.clientY - py;
		nodo?.setPointerCapture(e.pointerId);
		timer = setTimeout(() => {
			if (!movio) {
				arrastrando = true;
				onarrastre?.(posta.id, true, nodo?.offsetHeight || 300);
			}
		}, 350);
	}

	function sinTapa(nx: number, ny: number): { x: number; y: number } {
		// Las pilas se permiten: el papel cae libre donde se suelta (snap 1px).
		void hermanos;
		return { x: encajarGrid(nx), y: encajarGrid(ny) };
	}

	function onpointermove(e: PointerEvent) {
		const dist = Math.hypot(e.clientX - inicioX, e.clientY - inicioY);
		if (dist > 6) movio = true;
		if (!arrastrando || !movible) return;
		const p = sinTapa(e.clientX - dx, e.clientY - dy);
		px = p.x;
		py = p.y;
		onarrastre?.(posta.id, true, nodo?.offsetHeight || 300);
	}

	function onpointerup(e: PointerEvent) {
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		if (timer) clearTimeout(timer);
		timer = null;
		const dt = Date.now() - inicioT;
		const dist = Math.hypot(e.clientX - inicioX, e.clientY - inicioY);
		if (arrastrando) {
			arrastrando = false;
			// Suelta libre: snap de 1px (posiciones continuas, pilas permitidas).
			px = encajarGrid(px);
			py = encajarGrid(py);
			onarrastre?.(posta.id, false, nodo?.offsetHeight || 300);
			onmover(posta.id, px, py);
			return;
		}
		if (dist < 6 && dt < 400 && !(e.target as HTMLElement).closest('button, a')) {
			detalleAbierto = true;
		}
	}

	function voltear() {
		girada = !girada;
	}

	function oncontexto(e: MouseEvent) {
		e.preventDefault();
		voltear();
	}

	function ontecla(e: KeyboardEvent) {
		if (e.key === 'Escape') {
			if (detalleAbierto) detalleAbierto = false;
			else if (girada) girada = false;
			return;
		}
		if ((e.key === 'v' || e.key === 'V') && !(e.target as HTMLElement).closest('input, textarea')) {
			voltear();
			return;
		}
		if ((e.key === 'Enter' || e.key === ' ') && !(e.target as HTMLElement).closest('button, a, input, textarea')) {
			e.preventDefault();
			detalleAbierto = true;
		}
	}

	const resolver = createAction(() => postasApi.resolver(posta.id), {
		ok: 'Posta resuelto',
		fallback: 'Error al resolver',
		onDone: () => {
			detalleAbierto = false;
			onchange?.();
		}
	});
	const borrador = createAction(() => postasApi.borrar(posta.id), {
		ok: 'Posta borrado',
		fallback: 'Error al borrar',
		onDone: () => {
			detalleAbierto = false;
			onchange?.();
		}
	});
	const reservar = createAction(() => postasApi.reservar(posta.id), {
		ok: 'Posta reservada por 24 h',
		fallback: 'No se pudo reservar',
		onDone: () => {
			detalleAbierto = false;
			onchange?.();
		}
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
	class="absolute touch-none papel-drag"
	class:arrastrando
	class:girada
	class:fajo
	class:ajena
	class:fantasma
	class:resalta
	style="left: {px}px; top: {py}px; z-index: {arrastrando ? 50 : z}; width: {ancho}px; {movible ? 'cursor: grab;' : 'cursor: pointer;'}"
	role="button"
	tabindex="0"
	aria-label="Papelito {posta.titulo}{fajo ? ' (hay más papeles encima)' : ''}. Tocá para ver el detalle, click derecho o tecla V para voltearlo{movible ? ', mantené para moverlo' : ''}"
	title="Tocá para ver el detalle · click derecho o tecla V para voltear{movible ? ' · mantené para mover' : ''}"
	onpointerdown={onpointerdown}
	onpointermove={onpointermove}
	onpointerup={onpointerup}
	oncontextmenu={oncontexto}
	onkeydown={ontecla}
>
	<PostaPapel id={posta.id} estilo={posta.estilo} pin={accent} categoria={posta.categoria}>
		{#if alfiler}
			<span class="alfiler" aria-hidden="true"><Pin size={22} /></span>
		{/if}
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
			</div>
			<!-- Dorso: cuerpo, detalles, zona -->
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
			</div>
		</div>
	</PostaPapel>
</div>

<Modal bind:open={detalleAbierto} title={posta.titulo}>
	{#if pm}
		<p class="text-body font-semibold text-ink-900">{formatearPrecio(pm.precio, pm.moneda)}</p>
	{/if}
	{#if posta.cuerpo}
		<p class="mt-2 text-body leading-relaxed whitespace-pre-wrap text-ink-700">{posta.cuerpo}</p>
	{/if}
	<p class="mt-2 flex items-center gap-1 text-caption text-ink-600">
		<ZonaBadge zone={posta.zone} />
		<span>· {posta.author_username || 'Vecino'} · {relativo}</span>
	</p>
	<div class="mt-2 flex flex-wrap gap-1">
		<Badge color={accent}>{categorias.etiquetaDe(posta.categoria)}</Badge>
		{#if posta.resolved}<Badge color="var(--color-success)">Resuelta</Badge>{/if}
		{#if posta.reservada}<Badge color="var(--color-caution)">Reservada</Badge>{/if}
	</div>
	<PostaDetalles items={posta.items ?? []} />
	{#if conLugar}
		<LugarPapelito lat={posta.lat} lng={posta.lng} titulo={posta.titulo} />
	{/if}
	<div class="mt-4 flex flex-wrap gap-2">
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
		<a href="/postas/{posta.id}" class="inline-block text-caption underline hover:text-brand">
			ver detalle
		</a>
	</div>
</Modal>

<style>
	.flip {
		position: relative;
		transform-style: preserve-3d;
		transition: transform calc(var(--duration-slow) * 2) ease;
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
	.etiqueta-precio {
		border: 2px solid currentColor;
		border-radius: 3px;
		padding: 0.1rem 0.5rem;
		transform: rotate(-1.5deg);
		font-size: 1.15rem;
	}
	.papel-drag {
		transition:
			left var(--duration-slow) var(--ease-out),
			top var(--duration-slow) var(--ease-out),
			filter var(--duration-base) var(--ease-out),
			transform var(--duration-base) var(--ease-out);
	}
	.papel-drag.arrastrando {
		transform: scale(1.03);
		transition:
			filter var(--duration-base) var(--ease-out),
			transform var(--duration-base) var(--ease-out);
		filter: drop-shadow(0 22px 28px rgb(23 23 26 / 0.4));
	}
	.papel-drag.girada {
		filter: drop-shadow(0 12px 20px rgb(23 23 26 / 0.3));
	}
	/* Fajo: el de abajo muestra bordes múltiples (2-3 hojas debajo). */
	.papel-drag.fajo .flip {
		box-shadow:
			3px 3px 0 0 #f4efe2,
			3px 3px 0 1px rgb(23 23 26 / 0.35),
			6px 6px 0 0 #ece5d3,
			6px 6px 0 1px rgb(23 23 26 / 0.3);
	}
	/* Manos ajenas: halo sutil mientras un vecino lo mueve por el WS. */
	.papel-drag.ajena {
		filter: drop-shadow(0 0 14px rgb(64 120 200 / 0.55));
	}
	/* Fantasma: atenuado por filtro/búsqueda, sigue interactivo. */
	.papel-drag.fantasma {
		opacity: 0.35;
	}
	/* Resalta: coincide con la búsqueda del tablero. */
	.papel-drag.resalta {
		outline: 3px solid var(--color-brand);
		outline-offset: 3px;
	}
	/* Alfiler de la de arriba de la pila: clavado con token slow, quieto con reduced-motion. */
	.alfiler {
		position: absolute;
		top: -14px;
		left: 50%;
		z-index: 5;
		font-size: 1.6rem;
		transform: translateX(-50%);
		animation: clavar var(--duration-slow) var(--ease-out);
		pointer-events: none;
	}
	@keyframes clavar {
		0% { transform: translateX(-50%) translateY(-26px) scale(1.4); opacity: 0; }
		60% { transform: translateX(-50%) translateY(2px) scale(1); opacity: 1; }
		100% { transform: translateX(-50%) translateY(0); opacity: 1; }
	}
	@media (prefers-reduced-motion: reduce) {
		.alfiler {
			animation: none;
		}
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
