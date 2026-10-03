<!--
TYPE: Functional
ROLE: Panel de encuentro, precio y detecciones de la charla
RESPONSIBILITY: Acciones IA-propuestas (encuentro, precio, cierre) de una venta
MAIN OPERATION: Formularios de encuentro/precio + botones de detección
-->
<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
	/**
	 * @component PostaCharlaEncuentro
	 * @description Acciones de la charla en ventas (encuentro, precio, cierre).
	 */
	import { mensajesApi, postasApi } from '$lib/features/postas/api';
	import { session } from '$lib/stores/session.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import {
		MENSAJE_LIMITS,
		type Deteccion,
		type Posta,
		type PostaMensaje
	} from '$lib/domain/posta';
	import { tieneFechaHoraMinima } from '$lib/utils/format';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';

	type Props = {
		posta: Posta;
		detecciones: Deteccion[];
		encuentroAbierto: boolean;
		onmensaje: (m: PostaMensaje, d: Deteccion[]) => void;
		onchange?: () => void;
	};

	let {
		posta,
		detecciones = $bindable([]),
		encuentroAbierto = $bindable(false),
		onmensaje,
		onchange
	}: Props = $props();

	let lugar = $state('');
	let cuando = $state('');
	let fijando = $state(false);
	let errorEncuentro = $state('');
	let cerrando = $state(false);
	let errorCierre = $state('');
	let monto = $state('');
	let enviandoMonto = $state(false);
	let errorMonto = $state('');
	let confirmando = $state(false);
	let preguntando = $state(false);

	let esVenta = $derived(posta.categoria === 'venta_oferta');
	let soyAutor = $derived(session.esAutor(posta.author_id));
	let disponible = $derived(posta.disponible !== false);
	let esFlex = $derived(posta.flex_price === true);
	let puedeOfertar = $derived(esVenta && !soyAutor && disponible && esFlex);

	// Fija el encuentro con constancia en el feed.
	const fijarEncuentro = async () => {
		if (!lugar.trim() || !cuando.trim() || fijando) return;
		if (!tieneFechaHoraMinima(cuando)) {
			errorEncuentro = 'Precisá día y hora (ej. «Mañana 18 h») para fijar el encuentro';
			return;
		}
		fijando = true;
		errorEncuentro = '';
		try {
			const m = await mensajesApi.encuentro(posta.id, lugar.trim(), cuando.trim());
			onmensaje(m, detecciones.filter((d) => d.accion !== 'fijar_encuentro'));
			encuentroAbierto = false;
			lugar = '';
			cuando = '';
			onchange?.();
		} catch (e) {
			errorEncuentro = e instanceof Error ? e.message : caida('fijar el encuentro');
		} finally {
			fijando = false;
		}
	}

	// Pregunta "¿Está disponible?" y abre el hilo.
	const preguntar = async () => {
		if (preguntando) return;
		preguntando = true;
		try {
			const out = await mensajesApi.crear(posta.id, '¿Está disponible?');
			onmensaje(out.mensaje, out.detecciones ?? []);
		} finally {
			preguntando = false;
		}
	}

	// El autor confirma y deja constancia.
	const confirmarDisponibilidad = async () => {
		if (confirmando) return;
		confirmando = true;
		try {
			await postasApi.editar(posta.id, { disponible: true });
			const out = await mensajesApi.crear(posta.id, 'Sí, disponible');
			onmensaje(out.mensaje, out.detecciones ?? []);
			onchange?.();
		} finally {
			confirmando = false;
		}
	}

	// Propone precio como "Te ofrezco $X".
	const proponerPrecio = async () => {
		const m = monto.trim();
		if (!m || enviandoMonto) return;
		enviandoMonto = true;
		errorMonto = '';
		try {
			const out = await mensajesApi.crear(posta.id, `Te ofrezco $${m}`);
			onmensaje(out.mensaje, out.detecciones ?? []);
			monto = '';
		} catch (e) {
			errorMonto = e instanceof Error ? e.message : caida('enviar la oferta');
		} finally {
			enviandoMonto = false;
		}
	}

	// Cierra la posta con confirmación.
	const marcarCompletada = async () => {
		const ok = await confirmDialog
			.request({
				title: 'Marcar completada',
				message: `¿Dar por completa «${posta.titulo}»?`,
				okLabel: 'Marcar completada'
			})
			.catch(() => false);
		if (!ok || cerrando) return;
		cerrando = true;
		errorCierre = '';
		try {
			await postasApi.resolver(posta.id);
			detecciones = detecciones.filter((d) => d.accion !== 'proponer_cierre');
			onchange?.();
		} catch (e) {
			errorCierre = e instanceof Error ? e.message : caida('cerrar');
		} finally {
			cerrando = false;
		}
	}
</script>

{#if esVenta}
	<div class="mt-3 flex flex-wrap items-center gap-2 border-b border-ink-200 pb-3">
		{#if !soyAutor && session.getAutenticado()}
			<Button variant="secondary" size="sm" loading={preguntando} onclick={() => void preguntar()}>
				Preguntar
			</Button>
		{/if}
		{#if soyAutor}
			<Button variant="brand" size="sm" loading={confirmando} onclick={() => void confirmarDisponibilidad()}>
				Confirmar disponibilidad
			</Button>
		{/if}
		{#if !disponible}
			<p class="text-body text-ink-600" role="status">El vendedor marcó no disponible</p>
		{/if}
	</div>
{/if}

{#if detecciones.length > 0}
	<div class="mt-3 flex flex-col gap-2" role="status" aria-label="Sugerencias del lector">
		{#each detecciones as d (d.accion + d.tipo)}
			<div
				class="flex flex-wrap items-center justify-between gap-2 border border-caution bg-brand-soft px-3 py-2"
			>
				<p class="text-body text-ink-900">{d.resumen}</p>
				<div class="flex gap-2">
					{#if d.accion === 'fijar_encuentro'}
						<Button variant="brand" size="sm" onclick={() => (encuentroAbierto = true)}>
							Aceptar
						</Button>
					{:else if d.accion === 'proponer_cierre'}
						<Button variant="brand" size="sm" loading={cerrando} onclick={marcarCompletada}>
							Aceptar
						</Button>
					{/if}
					<Button
						variant="ghost"
						size="sm"
						onclick={() => (detecciones = detecciones.filter((x) => x !== d))}
					>
						Descartar
					</Button>
				</div>
				{#if d.accion === 'fijar_encuentro' && encuentroAbierto}
					<button
						class="text-caption underline opacity-70"
						onclick={() => (encuentroAbierto = !encuentroAbierto)}
					>
						{encuentroAbierto ? 'Ocultar encuentro' : 'Fijar encuentro'}
					</button>
				{/if}
			</div>
		{/each}
		{#if errorCierre}<ErrorBanner message={errorCierre} />{/if}
	</div>
{/if}

{#if encuentroAbierto}
	<form
		class="mt-3 flex flex-col gap-2 border-t border-ink-200 pt-3"
		onsubmit={(e) => {
			e.preventDefault();
			void fijarEncuentro();
		}}
	>
		<label class="flex flex-col gap-1 text-caption text-ink-600">
			Lugar
			<input
				class="border border-ink-200 bg-paper px-3 py-2 text-body text-ink-900"
				bind:value={lugar}
				maxlength={MENSAJE_LIMITS.encuentro.max}
				placeholder="Plaza central"
			/>
		</label>
		<label class="flex flex-col gap-1 text-caption text-ink-600">
			Cuándo
			<input
				class="border border-ink-200 bg-paper px-3 py-2 text-body text-ink-900"
				bind:value={cuando}
				maxlength={MENSAJE_LIMITS.encuentro.max}
				placeholder="Mañana 18 h"
			/>
		</label>
		{#if errorEncuentro}<ErrorBanner message={errorEncuentro} />{/if}
		<div class="flex justify-end gap-2">
			<Button variant="ghost" size="sm" onclick={() => (encuentroAbierto = false)}
				>Cancelar</Button
			>
			<Button variant="brand" size="sm" loading={fijando} onclick={() => void fijarEncuentro()}>
				Confirmar encuentro
			</Button>
		</div>
	</form>
{/if}

{#if puedeOfertar}
	<form
		class="mt-3 flex gap-2"
		onsubmit={(e) => {
			e.preventDefault();
			void proponerPrecio();
		}}
	>
		<input
			class="min-w-0 flex-1 border border-ink-200 bg-paper px-3 py-2 text-body text-ink-900"
			bind:value={monto}
			inputmode="numeric"
			placeholder="Proponer precio…"
			aria-label="Proponer precio"
		/>
		<Button variant="secondary" size="sm" loading={enviandoMonto} onclick={() => void proponerPrecio()}>
			Proponer precio
		</Button>
	</form>
	{#if errorMonto}<div class="mt-2"><ErrorBanner message={errorMonto} /></div>{/if}
{/if}
