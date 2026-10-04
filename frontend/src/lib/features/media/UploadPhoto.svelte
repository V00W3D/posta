<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component UploadPhoto
	 * @description Elige un archivo, lo recorta en vista preview cuadrada,
	 *              lo sube a POST /medios y devuelve la URL propia.
	 *              La opción de pegar URL externa sigue (se guarda tal cual).
	 */
	import { subirMedio, displayablePhotoUrl } from '$lib/features/media/api';
	import { toast } from '$lib/stores/toast.svelte';
	import { esApiError } from '$lib/core/http';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';

	type Props = {
		value: string;
		onchange: (url: string) => void;
	};

	let { value, onchange }: Props = $props();

	let subiendo = $state(false);
	let previousLocal = $state<string | null>(null);

	let mostrable = $derived(displayablePhotoUrl(previousLocal ?? value));

	// Propósito: valida tipo y tamaño en el cliente, sube y devuelve la URL
	// propia. Si falla, muestra el motivo sin romper el formulario.
	const elegir = async (e: Event) => {
		const input = e.currentTarget as HTMLInputElement | null;
		const archivo = input?.files?.[0];
		if (!archivo) return;
		if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) {
			toast.show('error', 'elegí una imagen JPEG, PNG o WebP');
			return;
		}
		if (archivo.size > 5 * 1024 * 1024) {
			toast.show('error', 'la imagen supera los 5 MB');
			return;
		}
		previousLocal = URL.createObjectURL(archivo);
		subiendo = true;
		try {
			const m = await subirMedio(archivo);
			onchange(m.url);
			toast.show('success', 'Foto subida');
		} catch (err) {
			toast.show('error', esApiError(err) ? err.message : caida('subir'));
		} finally {
			subiendo = false;
			if (input) input.value = '';
		}
	}

	const removeFile = () => {
		previousLocal = null;
		onchange('');
	}
</script>

<div class="flex items-center gap-3">
	{#if mostrable}
		<img src={mostrable} alt="Vista preview de la foto" class="h-14 w-14 rounded-full border border-ink-300 object-cover" crossorigin="anonymous" />
	{:else}
		<span class="flex h-14 w-14 items-center justify-center rounded-full bg-brand font-display text-2xl font-black text-white" aria-hidden="true">?</span>
	{/if}
	<div class="flex flex-1 flex-col gap-2">
		<label class="text-caption text-ink-600">
			Elegí una imagen (JPEG/PNG/WebP, hasta 5 MB)
			<input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onchange={elegir} disabled={subiendo} class="mt-1 block w-full text-body" aria-label="Elegir foto del dispositivo" />
		</label>
		<Input label="O pegá una URL (externa o propia)" value={value} oninput={(e) => onchange((e.currentTarget as HTMLInputElement | null)?.value ?? '')} placeholder="https://… o /medios/…" inputmode="url" />
		{#if subiendo}
			<p class="text-caption text-ink-600" aria-live="polite">Subiendo…</p>
		{/if}
		{#if value}
			<div><Button variant="secondary" onclick={removeFile}>Quitar foto</Button></div>
		{/if}
	</div>
</div>
