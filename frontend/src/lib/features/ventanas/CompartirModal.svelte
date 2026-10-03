<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
	/**
	 * @component CompartirModal
	 * @description Ventana de compartir (UI-38): vista previa del papelito,
	 *              campo con el enlace y Copiar, menú nativo en celular
	 *              y toast "Enlace copiado". Reutiliza Modal.
	 *
	 * @prop {boolean} open - Apertura (bindeable).
	 * @prop {string} titulo - Título de la posta (vista previa).
	 * @prop {string} cuerpo - Cuerpo de la posta (vista previa).
	 * @prop {string} enlace - Enlace compartible ya armado.
	 */
	import { copiarAlPortapapeles } from '$lib/features/postas/compartir';
	import { toast } from '$lib/stores/toast.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	type Props = {
		open: boolean;
		titulo: string;
		cuerpo: string;
		enlace: string;
	};

	let { open = $bindable(false), titulo, cuerpo, enlace }: Props = $props();

	let nativoDisponible = $derived(
		typeof navigator !== 'undefined' && typeof navigator.share === 'function'
	);

	// Propósito: copia el enlace y avisa con toast; si falla, muestra error.
	// Si falla, el usuario igual ve el campo para copiarlo a mano.
	const copiar = async () => {
		const ok = await copiarAlPortapapeles(enlace);
		toast.show(ok ? 'success' : 'error', ok ? 'Enlace copiado' : caida('copiar'));
	}

	// Propósito: abre el menú nativo (celular); si falla o se cancela, no avisa.
	// Si falla, no hace nada: el enlace sigue disponible para copiar.
	const compartirNativo = async () => {
		try {
			await navigator.share({ title: titulo, text: cuerpo, url: enlace });
		} catch {
			// Cancelado por el usuario o sin destino: nada que avisar.
		}
	}
</script>

<Modal bind:open title="Compartir" onclose={() => (open = false)}>
	<div class="flex flex-col gap-3">
		<blockquote class="rounded-md border border-ink-300 bg-paper px-3 py-2">
			<p class="text-body font-bold text-ink-900">{titulo}</p>
			<p class="line-clamp-3 text-body text-ink-700">{cuerpo}</p>
		</blockquote>
		<label class="flex flex-col gap-1 text-body font-bold text-ink-900">
			Enlace
			<input
				type="text"
				readonly
				value={enlace}
				aria-label="Enlace para compartir"
				onfocus={(e) => e.currentTarget.select()}
				class="min-h-[44px] rounded-md border border-ink-300 bg-paper px-3 text-body font-normal text-ink-900"
			/>
		</label>
		<div class="flex justify-end gap-2">
			<Button variant="secondary" size="sm" onclick={() => (open = false)}>Cancelar</Button>
			{#if nativoDisponible}
				<Button variant="secondary" size="sm" onclick={() => void compartirNativo()}>
					Más opciones…
				</Button>
			{/if}
			<Button variant="brand" size="sm" onclick={() => void copiar()}>Copiar</Button>
		</div>
	</div>
</Modal>
