<script lang="ts">
	/**
	 * @component ConfirmHost
	 * @description Host único del diálogo de confirmación — se monta una vez
	 *              en el layout y sirve a todos los `confirmDialog.request()`.
	 *              Reutiliza Modal para no tener dos sistemas de diálogo.
	 */

	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	const pending = $derived(confirmDialog.current);
</script>

<Modal
	open={pending !== null}
	title={pending?.title ?? ''}
	onclose={confirmDialog.cancel}
>
	{#if pending}
		<p class="mb-4 text-body text-ink-700">{pending.message}</p>
		<div class="flex justify-end gap-2">
			<Button variant="secondary" size="sm" onclick={confirmDialog.cancel}>
				{pending.cancelLabel}
			</Button>
			<Button
				variant={pending.danger ? 'danger' : 'brand'}
				size="sm"
				onclick={confirmDialog.accept}
			>
				{pending.okLabel}
			</Button>
		</div>
	{/if}
</Modal>
