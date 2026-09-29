<script lang="ts">
	/**
	 * @component ReportarModal
	 * @description Modal único de reporte (MOD-01): motivo de una lista
	 *              cerrada + detalle opcional de 200. Sirve para postas,
	 *              perfiles, grupos y mensajes con el mismo contrato.
	 *
	 * @prop {boolean} open - Apertura (bindeable).
	 * @prop {'posta'|'perfil'|'grupo'|'mensaje'} objetoTipo - Qué se reporta.
	 * @prop {string} objetoId - Id del objeto reportado.
	 * @prop {string} titulo - Título del modal.
	 */
	import { goto } from '$app/navigation';
	import { MOTIVO_REPORTE } from 'posta-shared';
	import { reportesApi } from '$lib/features/postas/api';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	interface Props {
		open: boolean;
		objetoTipo: 'posta' | 'perfil' | 'grupo' | 'mensaje';
		objetoId: string;
		titulo: string;
	}

	let { open = $bindable(false), objetoTipo, objetoId, titulo }: Props = $props();

	const ETIQUETAS: Record<string, string> = {
		spam: 'Spam o publicidad engañosa',
		estafa: 'Estafa o fraude',
		acoso: 'Acoso o insultos',
		contenido_sexual: 'Contenido sexual no deseado',
		violencia: 'Violencia o amenazas',
		datos_personales: 'Expone datos personales',
		otro: 'Otro motivo'
	};

	let motivo = $state('');
	let detalle = $state('');
	let error = $state('');
	let enviando = $state(false);

	// Propósito: abrir exige sesión; sin ella manda a /login y no muestra nada.
	// Efecto: resetea motivo, detalle y error en cada apertura.
	export function abrir() {
		if (!session.autenticado) {
			void goto('/login');
			return;
		}
		motivo = '';
		detalle = '';
		error = '';
		open = true;
	}

	// Propósito: valida motivo de lista + detalle ≤200 y lo manda al backend.
	// Si falla, muestra el error en el modal y con toast.
	async function enviar() {
		if (!MOTIVO_REPORTE.includes(motivo as (typeof MOTIVO_REPORTE)[number])) {
			error = 'Elegí un motivo de la lista.';
			return;
		}
		if (detalle.trim().length > 200) {
			error = 'El detalle entra en 200 caracteres.';
			return;
		}
		enviando = true;
		error = '';
		try {
			await reportesApi.reportar(objetoTipo, objetoId, motivo, detalle.trim() || undefined);
			open = false;
			toast.show('success', 'Gracias, lo vamos a revisar.');
		} catch (e) {
			error = e instanceof Error ? e.message : 'No se pudo enviar el reporte.';
			toast.show('error', error);
		} finally {
			enviando = false;
		}
	}
</script>

<Modal bind:open title={titulo} onclose={() => (open = false)}>
	<form
		onsubmit={(e) => {
			e.preventDefault();
			void enviar();
		}}
		class="flex flex-col gap-3"
	>
		<p class="text-body text-ink-700">Lo revisa el equipo de Posta. El reporte es anónimo.</p>
		<label class="flex flex-col gap-1 text-body font-bold text-ink-900">
			Motivo
			<select
				bind:value={motivo}
				required
				aria-label="Motivo del reporte"
				class="min-h-[44px] rounded-md border border-ink-300 bg-paper px-3 text-body font-normal text-ink-900"
			>
				<option value="" disabled>Elegí un motivo…</option>
				{#each MOTIVO_REPORTE as m (m)}
					<option value={m}>{ETIQUETAS[m] ?? m}</option>
				{/each}
			</select>
		</label>
		<label class="flex flex-col gap-1 text-body font-bold text-ink-900">
			Detalle <span class="font-normal text-ink-600">(opcional)</span>
			<textarea
				bind:value={detalle}
				maxlength={200}
				rows={2}
				placeholder="Contanos un poco más, si querés…"
				class="rounded-md border border-ink-300 bg-paper px-3 py-2 text-body font-normal text-ink-900"
			></textarea>
		</label>
		<p class="text-caption text-ink-600" aria-live="polite">{detalle.trim().length}/200</p>
		{#if error}
			<p class="text-body font-bold text-danger" role="alert">{error}</p>
		{/if}
		<div class="flex justify-end gap-2">
			<Button variant="secondary" size="sm" type="button" onclick={() => (open = false)}>
				Cancelar
			</Button>
			<Button variant="brand" size="sm" type="submit" loading={enviando} disabled={enviando}>
				{enviando ? 'Enviando…' : 'Enviar reporte'}
			</Button>
		</div>
	</form>
</Modal>
