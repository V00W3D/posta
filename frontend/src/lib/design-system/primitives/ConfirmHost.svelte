<script lang="ts">
	/**
	 * @component ConfirmHost
	 * @description Host único del diálogo de confirmación — se monta una vez
	 *              en el layout y sirve a todos los `confirmDialog.request()`.
	 *              Reutiliza Modal para no tener dos sistemas de diálogo.
	 *              UI-37: foco inicial en Cancelar (nunca en el destructivo)
	 *              y campo de confirmación para la baja (texto `BAJA`).
	 */

	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import { textoConfirmacionOk } from '$lib/features/ventanas/ventanas';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	const pending = $derived(confirmDialog.getCurrent());
	let escrito = $state('');

	// Propósito: cada request nuevo resetea el campo de confirmación.
	// Si falla (no hay request), no muestra nada.
	$effect(() => {
		if (pending) escrito = '';
	});

	let habilitado = $derived(
		pending ? textoConfirmacionOk(pending.textoConfirmacion, escrito) : false
	);
</script>

<Modal open={pending !== null} title={pending?.title ?? ''} onclose={confirmDialog.cancel}>
	{#if pending}
		<p class="mb-4 text-body text-ink-700">{pending.message}</p>
		{#if pending.textoConfirmacion}
			<label class="mb-4 flex flex-col gap-1 text-body font-bold text-ink-900">
				Escribí {pending.textoConfirmacion} para confirmar
				<input
					type="text"
					bind:value={escrito}
					autocomplete="off"
					aria-label="Texto de confirmación"
					placeholder={pending.textoConfirmacion}
					class="min-h-[44px] rounded-md border border-ink-300 bg-paper px-3 text-body font-normal text-ink-900"
				/>
			</label>
		{/if}
		<div class="flex justify-end gap-2">
			<!-- Propósito: Cancelar es el primer foco (autofocus): ninguna
			     acción destructiva arranca con el foco en el botón danger. -->
			<Button variant="secondary" size="sm" autofocus onclick={confirmDialog.cancel}>
				{pending.cancelLabel}
			</Button>
			<Button
				variant={pending.danger ? 'danger' : 'brand'}
				size="sm"
				disabled={!habilitado}
				onclick={confirmDialog.accept}
			>
				{pending.okLabel}
			</Button>
		</div>
	{/if}
</Modal>
