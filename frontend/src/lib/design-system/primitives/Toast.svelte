<script lang="ts">
	/**
	 * @component Toast
	 * @description Contenedor de notificaciones toast. Lee del store toast y
	 *              renderiza cada notificación con animación de entrada/salida.
	 */
	import { mensajes, type ToastMsg } from '$lib/stores/toast';

	let msgs: ToastMsg[] = $derived(mensajes());
</script>

{#if msgs.length > 0}
	<div class="fixed bottom-4 right-4 z-50 flex flex-col gap-2" role="status" aria-live="polite">
		{#each msgs as m (m.id)}
			<div
				class="rounded-[var(--radius-sm)] border px-4 py-3 text-sm shadow-lg
					{m.tipo === 'exito'
						? 'border-green-300 bg-green-50 text-green-800'
						: m.tipo === 'error'
							? 'border-red-300 bg-red-50 text-red-800'
							: 'border-[var(--color-ink-300)] bg-[var(--color-paper-raised)] text-[var(--color-ink-900)]'}"
			>
				{m.texto}
			</div>
		{/each}
	</div>
{/if}
