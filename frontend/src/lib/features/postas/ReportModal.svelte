<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component ReportarModal
	 * @description Modal único de reporte (UI-20): radios de motivo con una
	 * línea de explicación + detalle opcional /200. Pie Cancelar
	 * y Enviar reporte (azul); éxito con tilde. Sirve para
	 * postas, perfiles, grupos y mensajes con el mismo contrato.
	 *
	 * @prop {boolean} open - Apertura (bindeable).
	 * @prop {'posta'|'perfil'|'grupo'|'mensaje'} objectType - Qué se reporta.
	 * @prop {string} objectId - Id del objeto reportado.
	 * @prop {string} titulo - Título del modal.
	 */
	import { goto } from '$app/navigation';
	import { reportesApi } from '$lib/features/postas/api';
	import { session } from '$lib/stores.svelte';
	import { toast } from '$lib/stores.svelte';
	import {
		REPORT_REASONS_UI,
		REPORT_DETAIL_MAX,
		validateReport,
		canSendReport
	} from '$lib/features/ventanas';
	import Modal from '$lib/diseno/primitives/Modal.svelte';
	import Botonera from '$lib/diseno/primitives/Botonera.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';

	type Props = {
		/** Canal de la posta reportada: en mercado «spam» no se ofrece. */
		canal?: string | null;
		open: boolean;
		objectType: 'posta' | 'perfil' | 'grupo' | 'mensaje';
		objectId: string;
		titulo: string;
	};

	let { open = $bindable(false), objectType, objectId, titulo, canal = null }: Props = $props();

	let motivo = $state('');
	// En mercado publicar es el punto: «spam» no se ofrece, pero «inunda el
	// muro» sí, porque repetir lo mismo sigue siendo un problema.
	const listaMotivos = $derived(canal === 'mercado' ? REPORT_REASONS_UI.filter((m) => m.valor !== 'spam') : REPORT_REASONS_UI);
	let detalle = $state('');
	let error = $state('');
	let enviando = $state(false);
	let exito = $state(false);

	// Propósito: abrir exige sesión; sin ella manda a /ingresar y no muestra nada.
	// Efecto: resetea motivo, detalle, error y éxito en cada apertura.
	/** Símbolo `abrir` del componente. */
	export const abrir = () => {
		if (!session.isAuthenticated()) {
			void goto('/ingresar');
			return;
		}
		motivo = '';
		detalle = '';
		error = '';
		exito = false;
		open = true;
	}

	// Propósito: valida motivo de lista + detalle ≤200 y lo manda al backend.
	// Si falla, muestra el error en el modal y con toast. Mientras envía, el
	// modal es bloqueante: Esc y fondo no cierran (UI-20).
	const enviar = async () => {
		const invalido = validateReport(motivo, detalle);
		if (invalido) {
			error = invalido;
			return;
		}
		enviando = true;
		error = '';
		try {
			await reportesApi.reportar(objectType, objectId, motivo, detalle.trim() || undefined);
			exito = true;
		} catch (e) {
			error = e instanceof Error ? e.message : caida('enviar el reporte.');
			toast.show('error', error);
		} finally {
			enviando = false;
		}
	}

	const cerrar = () => {
		if (enviando) return;
		open = false;
	}
</script>

<Modal bind:open title={titulo} bloqueante={enviando} onclose={cerrar}>
	{#if exito}
		<div class="flex flex-col items-center gap-3 py-6 text-center">
			<span
				class="flex h-12 w-12 items-center justify-center  bg-brand text-white"
				aria-hidden="true"
			>
				<svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">
					<path d="M4 11.5l5 5L18 6" />
				</svg>
			</span>
			<p class="text-body font-bold text-ink-900">Gracias, lo vamos a revisar.</p>
			<Button variant="secondary" size="sm" onclick={cerrar}>Cerrar</Button>
		</div>
	{:else}
		<form
			onsubmit={(e) => {
				e.preventDefault();
				void enviar();
			}}
			class="flex flex-col gap-3"
		>
			<p class="text-body text-ink-700">Lo revisa el equipo de Posta. El reporte es anónimo.</p>
			<fieldset class="flex flex-col gap-1">
				<legend class="text-body font-bold text-ink-900">Motivo</legend>
				{#each listaMotivos as m (m.valor)}
					<label
						class="flex min-h-[44px] cursor-pointer items-start gap-2 px-2 py-1.5 hover:bg-ink-200"
					>
						<input type="radio" name="motivo-reporte" value={m.valor} bind:group={motivo} class="mt-1" />
						<span class="text-body text-ink-900">
							<strong>{m.titulo}</strong>
							<span class="text-ink-600"> · {m.explicacion}</span>
						</span>
					</label>
				{/each}
			</fieldset>
			<label class="flex flex-col gap-1 text-body font-bold text-ink-900">
				Contanos más <span class="font-normal text-ink-600">(opcional)</span>
				<textarea
					bind:value={detalle}
					maxlength={REPORT_DETAIL_MAX}
					rows={2}
					placeholder="Detalles (opcional)"
					class="round-md  border border-ink-300 bg-paper px-3 py-2 text-body font-normal text-ink-900"
				></textarea>
			</label>
			<p class="text-caption text-ink-600" aria-live="polite">
				{detalle.trim().length}/{REPORT_DETAIL_MAX}
			</p>
			{#if error}
				<p class="text-body font-bold text-danger" role="alert">{error}</p>
			{/if}
			<Botonera
				oncancelar={cerrar}
				deshabilitarCancelar={enviando}
				confirmar="Enviar reporte"
				confirmarOcupado="Enviando…"
				tipoConfirmar="submit"
				cargando={enviando}
				deshabilitado={!canSendReport(motivo, enviando)}
			/>
		</form>
	{/if}
</Modal>
