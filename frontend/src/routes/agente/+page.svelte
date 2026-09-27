<script lang="ts">
	/**
	 * @component Page
	 * @description Chat del agente publicador — conversación que arma el
	 *              borrador turno a turno (POST /borradores y
	 *              /borradores/:id/turno) con vista previa viva al lado
	 *              (mini-aviso de papelito con lo que falta marcado).
	 *              Micrófono: graba, convierte a WAV 16 kHz y transcribe
	 *              (POST /voz/transcribir) para mandar el texto. Al
	 *              completar: Publicar (toast + goto al detalle) y
	 *              Descartar con confirmación. Sin sesión muestra aviso
	 *              como /admin, sin llamar a la API.
	 */

	import { goto } from '$app/navigation';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { categorias } from '$lib/stores/categorias.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { agenteApi, vozApi, type BorradorVistaPrevia } from '$lib/features/agente/api';
	import { nuevaClave } from '$lib/features/postas/idempotencia';
	import { ApiError } from '$lib/core/http';
	import { mediaBlobAWav16k } from '$lib/features/agente/audio';
	import Masthead from '$lib/features/postas/Masthead.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import ErrorBanner from '$lib/design-system/primitives/ErrorBanner.svelte';
	import Badge from '$lib/design-system/primitives/Badge.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import { fechaPortada } from '$lib/utils/format';
	import { Mic, SendHorizontal, Trash2 } from '@lucide/svelte';

	const fecha = fechaPortada();

	interface Mensaje {
		rol: 'usuario' | 'agente';
		texto: string;
	}

	let mensajes = $state<Mensaje[]>([]);
	let borradorId = $state<string | null>(null);
	let previa = $state<BorradorVistaPrevia | null>(null);
	let completa = $state(false);
	let texto = $state('');
	let enviando = $state(false);
	let publicando = $state(false);
	let grabando = $state(false);
	let transcribiendo = $state(false);
	let error = $state<string | null>(null);
	let chatRef = $state<HTMLElement | null>(null);
	let clavePublicar: string | null = $state(null);

	let puedeEnviar = $derived(texto.trim().length > 0 && !enviando && !grabando);
	let acento = $derived(previa ? categorias.acentoDe(previa.categoria) : 'var(--color-brand)');

	/** Baja el chat al último mensaje (el turno nuevo entra abajo). */
	function bajarChat(): void {
		requestAnimationFrame(() => chatRef?.scrollTo({ top: chatRef.scrollHeight }));
	}

	// Propósito: manda un turno (abre el borrador o sigue el abierto) y
	// actualiza mensajes + previa; el error queda en banner, no en toast.
	async function enviarTurno(contenido: string): Promise<void> {
		const recorte = contenido.trim().slice(0, 2000);
		if (!recorte || enviando) return;
		enviando = true;
		error = null;
		mensajes = [...mensajes, { rol: 'usuario', texto: recorte }];
		texto = '';
		bajarChat();
		try {
			const out = borradorId
				? await agenteApi.turno(borradorId, recorte)
				: await agenteApi.abrir(recorte);
			borradorId = out.borrador_id;
			previa = out.vista_previa;
			completa = out.completa;
			mensajes = [...mensajes, { rol: 'agente', texto: out.respuesta }];
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo mandar el mensaje';
		} finally {
			enviando = false;
			bajarChat();
		}
	}

	/** Graba con el micrófono, transcribe a WAV 16 kHz y manda el texto. */
	let detener = $state<(() => void) | null>(null);
	async function grabarYTranscribir(): Promise<void> {
		if (grabando) return;
		let stream: MediaStream | null = null;
		try {
			stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		} catch (e) {
			if (
				e instanceof DOMException &&
				(e.name === 'NotAllowedError' || e.name === 'SecurityError')
			) {
				error =
					'El micrófono está bloqueado: permitilo en el candado del navegador y probá de nuevo';
			} else if (e instanceof DOMException && e.name === 'NotFoundError') {
				error = 'No se encontró micrófono en este dispositivo';
			} else {
				error = 'No se pudo abrir el micrófono';
			}
			return;
		}
		const grabador = new MediaRecorder(stream);
		const partes: Blob[] = [];
		grabador.ondataavailable = (ev) => {
			if (ev.data.size > 0) partes.push(ev.data);
		};
		const terminado = new Promise<Blob>((resolver) => {
			grabador.onstop = () =>
				resolver(new Blob(partes, { type: grabador.mimeType || 'audio/webm' }));
		});
		grabador.start();
		grabando = true;
		// Propósito: graba hasta 8 s pero se puede detener antes; sin botón
		// la grabación quedaba fija aunque el vecino terminara de hablar.
		await new Promise<void>((r) => {
			const to = setTimeout(() => {
				detener = null;
				r();
			}, 8000);
			detener = () => {
				clearTimeout(to);
				detener = null;
				r();
			};
		});
		detener = null;
		try {
			grabador.stop();
		} catch {
			error = 'No se pudo convertir el audio, probá grabar de nuevo';
			stream.getTracks().forEach((t) => t.stop());
			grabando = false;
			return;
		}
		const crudo = await terminado;
		stream.getTracks().forEach((t) => t.stop());
		grabando = false;
		transcribiendo = true;
		error = null;
		try {
			const wav = await mediaBlobAWav16k(crudo);
			const { texto: dicho } = await vozApi.transcribir(wav);
			if (dicho.trim()) await enviarTurno(dicho);
			else toast.show('warning', 'No se entendió nada, probá de nuevo');
		} catch (e) {
			if (e instanceof ApiError && e.status === 413) {
				error = 'El audio es muy largo, probá con uno más corto';
			} else if (e instanceof ApiError && e.status === 503) {
				error = 'La transcripción no está disponible ahora, escribí el mensaje';
			} else if (e instanceof Error && /decode|convert|audio/i.test(e.message)) {
				error = 'No se pudo convertir el audio, probá grabar de nuevo';
			} else {
				error = e instanceof Error ? e.message : 'No se pudo transcribir el audio';
			}
		} finally {
			transcribiendo = false;
		}
	}

	// Propósito: publica el borrador completo y lleva al detalle de la posta.
	async function publicar(): Promise<void> {
		if (!borradorId || publicando) return;
		publicando = true;
		error = null;
		try {
			const posta = await agenteApi.publicar(borradorId, (clavePublicar ??= nuevaClave()));
			clavePublicar = null;
			toast.show('success', '¡Posta publicada!');
			await goto(`/postas/${posta.id}`);
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo publicar';
		} finally {
			publicando = false;
		}
	}

	// Propósito: pide confirmación danger y descarta el borrador.
	async function descartar(): Promise<void> {
		if (!borradorId) return;
		let ok = false;
		try {
			ok = await confirmDialog.request({
				title: 'Descartar borrador',
				message: '¿Descartar lo conversado? Se pierde el borrador.',
				okLabel: 'Descartar',
				danger: true
			});
		} catch {
			return;
		}
		if (!ok) return;
		try {
			await agenteApi.descartar(borradorId);
			toast.show('info', 'Borrador descartado');
			borradorId = null;
			previa = null;
			completa = false;
			mensajes = [];
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo descartar';
		}
	}
</script>

<svelte:head><title>Agente — Posta</title></svelte:head>

<Masthead {fecha} />

<main class="mx-auto max-w-6xl px-4 py-8">
	<h2 class="font-display text-2xl font-semibold text-ink-900">Agente publicador</h2>
	<p class="mt-1 text-caption text-ink-600">
		Contale en criollo qué querés publicar y te arma la posta.
	</p>

	{#if !session.autenticado}
		<div class="mt-6 flex flex-col gap-3 border border-ink-200 bg-paper-raised px-5 py-6">
			<p class="text-body text-ink-700">Entrá con tu cuenta para conversar con el agente.</p>
			<a href="/login" class="text-caption underline hover:text-brand">Ir a Entrar</a>
		</div>
	{:else}
		{#if error}
			<div class="mt-4"><ErrorBanner message={error} /></div>
		{/if}
		<div class="mt-6 grid gap-6 lg:grid-cols-2">
			<section
				aria-label="Conversación"
				class="flex flex-col border border-ink-200 bg-paper-raised"
			>
				<div
					bind:this={chatRef}
					class="flex max-h-[24rem] min-h-[16rem] flex-col gap-3 overflow-y-auto px-4 py-4"
					role="log"
					aria-live="polite"
				>
					{#if mensajes.length === 0}
						<p class="text-body text-ink-600">
							Probá con algo como «Vendo bici a $150000 en Barrio Sur».
						</p>
					{/if}
					{#each mensajes as m}
						<p
							class="max-w-[85%] px-3 py-2 text-body leading-relaxed {m.rol === 'usuario'
								? 'self-end bg-brand text-on-brand'
								: 'self-start border border-ink-200 bg-paper text-ink-900'}"
						>
							{m.texto}
						</p>
					{/each}
					{#if enviando || transcribiendo}
						<p class="self-start text-caption text-ink-600" role="status">
							{transcribiendo ? 'Transcribiendo…' : 'El agente está escribiendo…'}
						</p>
					{/if}
				</div>
				<form
					class="flex items-center gap-2 border-t border-ink-200 px-3 py-3"
					onsubmit={(e) => {
						e.preventDefault();
						void enviarTurno(texto);
					}}
				>
					<div class="min-w-0 flex-1">
						<Input
							label="Mensaje al agente"
							placeholder="Escribí acá…"
							bind:value={texto}
							disabled={enviando || grabando || transcribiendo}
							maxlength={2000}
						/>
					</div>
					<Button
						variant="secondary"
						size="sm"
						loading={grabando || transcribiendo}
						disabled={enviando}
						onclick={() => void grabarYTranscribir()}
						aria-label="Hablar por micrófono"
					>
						<Mic size={15} />
						{grabando ? 'Grabando…' : 'Hablar'}
					</Button>
					{#if grabando}
						<Button
							variant="ghost"
							size="sm"
							onclick={() => detener?.()}
							aria-label="Detener grabación"
						>
							Detener
						</Button>
					{/if}
					<Button
						variant="brand"
						size="sm"
						type="submit"
						loading={enviando}
						disabled={!puedeEnviar}
					>
						<SendHorizontal size={15} />
						Enviar
					</Button>
				</form>
			</section>

			<aside
				aria-label="Vista previa"
				class="flex flex-col border border-ink-200 bg-paper-raised px-5 pt-5 pb-4"
				style="border-top: 2px solid {acento}; border-radius: var(--radius-xs);"
			>
				{#if previa}
					<div class="flex items-center justify-between gap-2">
						<Badge color={acento}>{categorias.etiquetaDe(previa.categoria)}</Badge>
						{#if completa}
							<Badge color="var(--color-success)">Completa</Badge>
						{/if}
					</div>
					<h3 class="mt-3 font-display text-body-lg leading-snug font-semibold text-ink-900">
						{previa.titulo || 'Todavía sin título'}
					</h3>
					{#if previa.cuerpo}
						<p class="mt-2 text-body leading-relaxed whitespace-pre-line text-ink-700">
							{previa.cuerpo}
						</p>
					{/if}
					<dl class="mt-3 flex flex-col gap-1 text-body text-ink-700">
						{#each Object.entries(previa.items) as [clave, valor]}
							<div class="flex gap-2">
								<dt class="shrink-0 font-medium text-ink-900">{clave}:</dt>
								<dd class="min-w-0 flex-1">{valor}</dd>
							</div>
						{/each}
					</dl>
					{#if previa.faltante.length > 0}
						<p class="mt-3 border-t border-ink-200 pt-3 text-caption text-ink-600">
							Te falta: {previa.faltante.join(', ')}
						</p>
					{/if}
					<div class="mt-4 flex justify-end gap-2">
						<Button variant="danger" size="sm" onclick={() => void descartar()}>
							<Trash2 size={14} />
							Descartar
						</Button>
						<Button
							variant="brand"
							size="sm"
							loading={publicando}
							disabled={!completa}
							onclick={() => void publicar()}
						>
							Publicar
						</Button>
					</div>
				{:else}
					<p class="text-body text-ink-600">
						Acá vas a ver la posta mientras la arman: título, datos y lo que falte.
					</p>
				{/if}
			</aside>
		</div>
	{/if}
</main>
