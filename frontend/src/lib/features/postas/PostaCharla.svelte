<script lang="ts">
	/**
	 * @component PostaCharla
	 * @description Sección "Charla" del detalle: feed cronológico de mensajes
	 *              con polling simple cada 10 s (solo pestaña visible, sin
	 *              realtime), aviso de monitoreo IA, envío con pending y error
	 *              inline, y panel de detecciones con acciones propuestas.
	 */
	import { onMount, onDestroy } from 'svelte';
	import { mensajesApi, postasApi } from '$lib/features/postas/api';
	import { session } from '$lib/stores/session.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { MENSAJE_LIMITS, type Deteccion, type Posta, type PostaMensaje } from '$lib/domain/posta';
	import { formatoFechaSeguro, tieneFechaHoraMinima } from '$lib/utils/format';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import ReportarModal from '$lib/features/postas/ReportarModal.svelte';

	interface Props {
		posta: Posta;
		onchange?: () => void;
	}

	let { posta, onchange }: Props = $props();

	let mensajes = $state<PostaMensaje[]>([]);
	let cargando = $state(true);
	let errorCarga = $state('');
	let total = $state(0);
	let hayMas = $state(false);
	const PAGE = 50;
	let texto = $state('');
	let enviando = $state(false);
	let errorEnvio = $state('');
	let detecciones = $state<Deteccion[]>([]);
	let cancelConstancia = $state(false);
	let encuentroAbierto = $state(false);
	let lugar = $state('');
	let cuando = $state('');
	let fijando = $state(false);
	let errorEncuentro = $state('');
	let cerrando = $state(false);
	let errorCierre = $state('');
	let timer: ReturnType<typeof setInterval> | null = null;
	let monto = $state('');
	let enviandoMonto = $state(false);
	let errorMonto = $state('');
	let confirmando = $state(false);
	let preguntando = $state(false);
	let editandoId = $state<string | null>(null);
	let edicionTexto = $state('');
	let mensajeReportado = $state('');
	let modalReporte = $state(false);
	let reportarRef = $state<{ abrir: () => void } | null>(null);

	let esVenta = $derived(posta.categoria === 'venta_oferta');
	let soyAutor = $derived(session.esAutor(posta.author_id));
	let disponible = $derived(posta.disponible !== false);
	let esFlex = $derived(posta.flex_price === true);
	let puedeOfertar = $derived(esVenta && !soyAutor && disponible && esFlex);

	/** El backend no manda username: propio → "Vos", ajeno → "La otra persona". */
	function etiqueta(m: PostaMensaje): string {
		return session.esAutor(m.author_id) ? 'Vos' : 'La otra persona';
	}

	/** Ventana de edición propia: 15 minutos desde la creación. */
	function editable(m: PostaMensaje): boolean {
		if (!session.esAutor(m.author_id)) return false;
		const t = new Date(m.created_at).getTime();
		return Number.isFinite(t) && Date.now() - t <= 15 * 60 * 1000;
	}

	// Propósito: refresca el feed sin pisar el input; decide si hubo error de carga.
	async function refrescar() {
		try {
			mensajes = await mensajesApi.listar(posta.id, PAGE, 0);
			hayMas = mensajes.length >= PAGE;
			total = mensajes.length;
			errorCarga = '';
		} catch (e) {
			errorCarga = e instanceof Error ? e.message : 'No se pudo cargar la charla';
		} finally {
			cargando = false;
		}
	}

	// Propósito: carga los anteriores (hacia atrás) anteponiéndolos al feed.
	async function cargarAnteriores() {
		try {
			const prev = await mensajesApi.listar(posta.id, PAGE, mensajes.length);
			if (prev.length === 0) {
				hayMas = false;
				return;
			}
			mensajes = [...prev, ...mensajes];
			hayMas = prev.length >= PAGE;
		} catch (e) {
			errorCarga = e instanceof Error ? e.message : 'No se pudo cargar la charla';
		}
	}

	// Propósito: edita el propio mensaje en ventana; si falla, error inline.
	async function guardarEdicion(m: PostaMensaje, cuerpo: string) {
		const c = cuerpo.trim();
		if (!c) return;
		try {
			const upd = await mensajesApi.editar(posta.id, m.id, c);
			mensajes = mensajes.map((x) => (x.id === m.id ? upd : x));
			editandoId = null;
		} catch (e) {
			errorEnvio = e instanceof Error ? e.message : 'No se pudo editar';
		}
	}

	// Propósito: borra el propio mensaje con confirmación (ajeno → 403 del backend).
	async function borrar(m: PostaMensaje) {
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Borrar mensaje',
				message: '¿Borrar tu mensaje de la charla?',
				okLabel: 'Borrar'
			});
		} catch {
			return;
		}
		if (!ok) return;
		try {
			await mensajesApi.borrar(posta.id, m.id);
			mensajes = mensajes.filter((x) => x.id !== m.id);
		} catch (e) {
			errorEnvio = e instanceof Error ? e.message : 'No se pudo borrar';
		}
	}

	// Propósito: guarda el mensaje y expone las detecciones; si falla, error inline.
	async function enviar() {
		const cuerpo = texto.trim();
		if (!cuerpo || enviando) return;
		enviando = true;
		errorEnvio = '';
		try {
			const out = await mensajesApi.crear(posta.id, cuerpo);
			mensajes = [...mensajes, out.mensaje];
			detecciones = out.detecciones ?? [];
			cancelConstancia = (out.detecciones ?? []).some((d) => d.accion === 'registrar_cancelacion');
			for (const d of detecciones) {
				if (d.accion === 'fijar_encuentro') encuentroAbierto = true;
			}
			texto = '';
		} catch (e) {
			errorEnvio = e instanceof Error ? e.message : 'No se pudo enviar';
		} finally {
			enviando = false;
		}
	}

	// Propósito: fija el encuentro (lugar + cuándo editables) con constancia en el feed.
	async function fijarEncuentro() {
		if (!lugar.trim() || !cuando.trim() || fijando) return;
		if (!tieneFechaHoraMinima(cuando)) {
			errorEncuentro = 'Precisá día y hora (ej. «Mañana 18 h») para fijar el encuentro';
			return;
		}
		fijando = true;
		errorEncuentro = '';
		try {
			const m = await mensajesApi.encuentro(posta.id, lugar.trim(), cuando.trim());
			mensajes = [...mensajes, m];
			encuentroAbierto = false;
			detecciones = detecciones.filter((d) => d.accion !== 'fijar_encuentro');
			lugar = '';
			cuando = '';
			onchange?.();
		} catch (e) {
			errorEncuentro = e instanceof Error ? e.message : 'No se pudo fijar el encuentro';
		} finally {
			fijando = false;
		}
	}

	// Propósito: el comprador pregunta "¿Está disponible?" y abre el hilo.
	async function preguntar() {
		if (preguntando || enviando) return;
		preguntando = true;
		errorEnvio = '';
		try {
			const out = await mensajesApi.crear(posta.id, '¿Está disponible?');
			mensajes = [...mensajes, out.mensaje];
			detecciones = out.detecciones ?? [];
		} catch (e) {
			errorEnvio = e instanceof Error ? e.message : 'No se pudo enviar';
		} finally {
			preguntando = false;
		}
	}

	// Propósito: el autor confirma (PATCH disponible:true) y deja
	// constancia automática "Sí, disponible" en el hilo.
	async function confirmarDisponibilidad() {
		if (confirmando) return;
		confirmando = true;
		errorEnvio = '';
		try {
			await postasApi.editar(posta.id, { disponible: true });
			const out = await mensajesApi.crear(posta.id, 'Sí, disponible');
			mensajes = [...mensajes, out.mensaje];
			detecciones = out.detecciones ?? [];
			onchange?.();
		} catch (e) {
			errorEnvio = e instanceof Error ? e.message : 'No se pudo confirmar';
		} finally {
			confirmando = false;
		}
	}

	// Propósito: el comprador propone precio como mensaje "Te ofrezco $X".
	async function proponerPrecio() {
		const m = monto.trim();
		if (!m || enviandoMonto) return;
		enviandoMonto = true;
		errorMonto = '';
		try {
			const out = await mensajesApi.crear(posta.id, `Te ofrezco $${m}`);
			mensajes = [...mensajes, out.mensaje];
			detecciones = out.detecciones ?? [];
			monto = '';
		} catch (e) {
			errorMonto = e instanceof Error ? e.message : 'No se pudo enviar la oferta';
		} finally {
			enviandoMonto = false;
		}
	}

	// Propósito: cierra la posta con confirmación (solo el autor resuelve).
	// La autorización real es del backend.
	async function marcarCompletada() {
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Marcar completada',
				message: `¿Dar por completa «${posta.titulo}»?`,
				okLabel: 'Marcar completada'
			});
		} catch {
			return;
		}
		if (!ok || cerrando) return;
		cerrando = true;
		errorCierre = '';
		try {
			await postasApi.resolver(posta.id);
			detecciones = detecciones.filter((d) => d.accion !== 'proponer_cierre');
			onchange?.();
		} catch (e) {
			errorCierre = e instanceof Error ? e.message : 'No se pudo cerrar';
		} finally {
			cerrando = false;
		}
	}

	onMount(() => {
		void refrescar();
		// Polling simple cada 10 s, solo con pestaña visible (no hay realtime).
		timer = setInterval(() => {
			if (document.visibilityState === 'visible') void refrescar();
		}, 10_000);
	});

	onDestroy(() => {
		if (timer) clearInterval(timer);
	});
</script>

<section
	aria-label="Charla de la posta"
	class="mt-4 border border-ink-200 bg-paper-raised px-6 py-4"
	style="border-radius: var(--radius-xs);"
>
	<h2 class="font-display text-lg font-semibold text-ink-900">Charla</h2>
	<p class="mt-1 text-caption text-ink-600">Conversación monitoreada por IA — propone, no decide</p>

	{#if esVenta}
		<div class="mt-3 flex flex-wrap items-center gap-2 border-b border-ink-200 pb-3">
			{#if !soyAutor && session.autenticado}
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

	{#if !session.autenticado}
		<p class="mt-3 text-body text-ink-700">
			Tenés que <a href="/login" class="text-brand hover:underline">entrar</a> para participar en la charla.
		</p>
	{:else if cargando}
		<p class="mt-3 text-body text-ink-600">Cargando charla…</p>
	{:else}
		{#if errorCarga}<div class="mt-3"><ErrorBanner message={errorCarga} /></div>{/if}
		{#if hayMas}
			<Button variant="ghost" size="sm" onclick={() => void cargarAnteriores()}>
				Cargar anteriores
			</Button>
		{/if}
		<ol class="mt-3 flex flex-col gap-2">
			{#each mensajes as m (m.id)}
				{@const propio = session.esAutor(m.author_id)}
				<li class="flex {propio ? 'justify-end' : 'justify-start'}">
					<div
						class="max-w-[80%] border border-ink-200 px-3 py-2 {propio
							? 'bg-ink-900 text-paper'
							: 'bg-paper text-ink-900'}"
						style="border-radius: var(--radius-xs);"
					>
						<p class="text-caption opacity-70">
							{etiqueta(m)} · {formatoFechaSeguro(m.created_at)}
						</p>
						{#if editandoId === m.id}
							<form
								class="mt-1 flex gap-2"
								onsubmit={(e) => {
									e.preventDefault();
									void guardarEdicion(m, edicionTexto);
								}}
							>
								<input
									class="min-w-0 flex-1 border border-ink-200 bg-paper px-2 py-1 text-body text-ink-900"
									bind:value={edicionTexto}
									maxlength={MENSAJE_LIMITS.cuerpo.max}
									aria-label="Editar mensaje"
								/>
								<Button variant="brand" size="sm" onclick={() => void guardarEdicion(m, edicionTexto)}>
									Guardar
								</Button>
							</form>
						{:else}
							<p class="mt-0.5 text-body whitespace-pre-wrap">{m.cuerpo}</p>
						{/if}
						{#if propio}
							<div class="mt-1 flex gap-2">
								{#if editable(m) && editandoId !== m.id}
									<button
										class="text-caption underline opacity-70"
										onclick={() => {
											editandoId = m.id;
											edicionTexto = m.cuerpo;
										}}
									>
										Editar
									</button>
								{/if}
								<button class="text-caption underline opacity-70" onclick={() => void borrar(m)}>
									Borrar
								</button>
							</div>
						{:else}
							<div class="mt-1 flex gap-2">
								<button
									class="min-h-[44px] text-caption underline opacity-70"
									aria-label="Reportar este mensaje"
									onclick={() => {
										mensajeReportado = m.id;
										reportarRef?.abrir();
									}}
								>
									Reportar
								</button>
							</div>
						{/if}
					</div>
				</li>
			{:else}
				<li class="text-body text-ink-600">Todavía no hay mensajes. Rompé el hielo.</li>
			{/each}
		</ol>

		{#if cancelConstancia}
			<p class="mt-3 border border-caution px-3 py-2 text-body text-ink-900">
				Quedó constancia de la cancelación en la charla. Si sos el autor, podés resolver o borrar la
				posta desde el feed.
			</p>
		{/if}

		{#if detecciones.length > 0}
			<div class="mt-3 flex flex-col gap-2 border-t border-ink-200 pt-3">
				{#each detecciones as d (d.accion + d.tipo)}
					<div class="flex flex-wrap items-center justify-between gap-2">
						<p class="text-body text-ink-700">{d.resumen}</p>
						{#if d.accion === 'fijar_encuentro'}
							<Button
								variant="secondary"
								size="sm"
								onclick={() => (encuentroAbierto = !encuentroAbierto)}
							>
								{encuentroAbierto ? 'Ocultar encuentro' : 'Fijar encuentro'}
							</Button>
						{:else if d.accion === 'proponer_cierre'}
							<Button variant="brand" size="sm" loading={cerrando} onclick={marcarCompletada}>
								Marcar completada
							</Button>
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
				<label class="text-caption text-ink-600" for="charla-lugar">Lugar</label>
				<input
					id="charla-lugar"
					class="border border-ink-200 bg-paper px-3 py-2 text-body text-ink-900"
					bind:value={lugar}
					maxlength={MENSAJE_LIMITS.encuentro.max}
					placeholder="Plaza central"
				/>
				<label class="text-caption text-ink-600" for="charla-cuando">Cuándo</label>
				<input
					id="charla-cuando"
					class="border border-ink-200 bg-paper px-3 py-2 text-body text-ink-900"
					bind:value={cuando}
					maxlength={MENSAJE_LIMITS.encuentro.max}
					placeholder="Mañana 18 h"
				/>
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

		<form
			class="mt-3 flex gap-2"
			onsubmit={(e) => {
				e.preventDefault();
				void enviar();
			}}
		>
			<input
				class="min-w-0 flex-1 border border-ink-200 bg-paper px-3 py-2 text-body text-ink-900"
				bind:value={texto}
				maxlength={MENSAJE_LIMITS.cuerpo.max}
				placeholder="Escribí tu mensaje…"
				aria-label="Mensaje"
			/>
			<Button variant="brand" size="sm" loading={enviando} onclick={() => void enviar()}
				>Enviar</Button
			>
		</form>
		{#if errorEnvio}<div class="mt-2"><ErrorBanner message={errorEnvio} /></div>{/if}
	{/if}
	<ReportarModal
		bind:this={reportarRef}
		bind:open={modalReporte}
		objetoTipo="mensaje"
		objetoId={mensajeReportado}
		titulo="Reportar mensaje"
	 />
</section>
