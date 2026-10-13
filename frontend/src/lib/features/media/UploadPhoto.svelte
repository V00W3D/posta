<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component UploadPhoto
	 * @description Elige un archivo, lo recorta en vista preview cuadrada,
	 * lo sube a POST /medios y devuelve la URL propia.
	 * La opción de pegar URL externa sigue (se guarda tal cual).
	 */
	import { subirMedio, displayablePhotoUrl } from '$lib/features/media/api';
	import { toast } from '$lib/core/toast.svelte';
	import { esApiError } from '$lib/core/http';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';

	type Props = {
		value: string;
		onchange: (url: string) => void;
		/** Nombre para las iniciales del avatar cuando no hay foto. */
		username?: string;
	};

	let { value, onchange, username = '?' }: Props = $props();

	let subiendo = $state(false);
	let previousLocal = $state<string | null>(null);
	let fileInput: HTMLInputElement | null = $state(null);
	let fileName = $state('');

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
			toast.show('error', 'La imagen supera los 5 MB. Probá con una más liviana.');
			return;
		}
		previousLocal = URL.createObjectURL(archivo);
		fileName = archivo.name;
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
		fileName = '';
		onchange('');
	}
</script>

<div class="flex items-center gap-3">
	<Avatar username={username} fotoUrl={mostrable} tamano={64} />
	<div class="flex flex-1 flex-col gap-2">
		<label class="text-caption text-ink-600" for="foto-archivo">Elegí una imagen (JPEG/PNG/WebP, hasta 5 MB)</label>
		<div class="flex flex-wrap items-center gap-2">
			<Button variant="secondary" onclick={() => fileInput?.click()} disabled={subiendo}>Elegir imagen</Button>
			{#if fileName}<span class="text-caption text-ink-600">{fileName}</span>{/if}
		</div>
		<input id="foto-archivo" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onchange={elegir} disabled={subiendo} class="sr-only" bind:this={fileInput} aria-label="Elegir foto del dispositivo" />
		<Input label="O pegá una URL" value={value} oninput={(e) => onchange((e.currentTarget as HTMLInputElement | null)?.value ?? '')} placeholder="https://…" inputmode="url" />
		{#if subiendo}
			<p class="text-caption text-ink-600" aria-live="polite">Subiendo…</p>
		{/if}
		{#if value}
			<div><Button variant="secondary" onclick={removeFile}>Quitar foto</Button></div>
		{/if}
	</div>
</div>
