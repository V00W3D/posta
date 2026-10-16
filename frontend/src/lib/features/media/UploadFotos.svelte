<script module>
	import { POST_LIMITS } from '$lib/contracts/limits';
	/** Tope de fotos por posta (fuente única: POST_LIMITS). */
	export const MAX_FOTOS = POST_LIMITS.fotos.max;
</script>

<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component UploadFotos
	 * @description Elige archivos (varios a la vez), los sube uno por uno a
	 * POST /medios y devuelve la lista de URLs propias. También acepta pegar
	 * URLs externas de a una. Tope: 6 fotos por posta.
	 */
	import { subirMedio, displayablePhotoUrl } from '$lib/features/media/api';
	import { toast } from '$lib/core/toast.svelte';
	import { esApiError } from '$lib/core/http';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';

	type Props = {
		values: string[];
		onchange: (urls: string[]) => void;
	};

	let { values, onchange }: Props = $props();

	let uploading = $state(0);
	let pasted = $state('');
	let fileInput: HTMLInputElement | null = $state(null);

	// Propósito: valida tipo y tamaño en el cliente, sube y agrega las URLs
	// propias en orden. Si falla alguna, muestra el motivo y sigue con el resto.
	const pick = async (e: Event) => {
		const input = e.currentTarget as HTMLInputElement | null;
		const archivos = [...(input?.files ?? [])].slice(0, MAX_FOTOS - values.length);
		if (input) input.value = '';
		for (const archivo of archivos) {
			if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) {
				toast.show('error', 'Elegí imágenes JPEG, PNG o WebP.');
				continue;
			}
			if (archivo.size > 5 * 1024 * 1024) {
				toast.show('error', 'Una imagen supera los 5 MB. Probá con una más liviana.');
				continue;
			}
			uploading += 1;
			try {
				const m = await subirMedio(archivo);
				onchange([...values, m.url]);
				toast.show('success', 'Foto subida');
			} catch (err) {
				toast.show('error', esApiError(err) ? err.message : caida('subir'));
			} finally {
				uploading -= 1;
			}
		}
	}

	const addPasted = () => {
		const url = pasted.trim();
		if (!url || values.length >= MAX_FOTOS) return;
		onchange([...values, url]);
		pasted = '';
	}

	const removeAt = (i: number) => {
		onchange(values.filter((_, n) => n !== i));
	}

	const move = (i: number, dir: -1 | 1) => {
		const j = i + dir;
		if (j < 0 || j >= values.length) return;
		const next = [...values];
		[next[i], next[j]] = [next[j]!, next[i]!];
		onchange(next);
	}
</script>

<div class="flex flex-col gap-2">
	{#if values.length > 0}
		<ul class="flex flex-wrap gap-2" aria-label="Fotos elegidas">
			{#each values as url, i (url)}
				<li class="relative">
					<img src={displayablePhotoUrl(url)} alt={`Foto ${i + 1}`} class="h-14 w-14 border border-ink-300 object-cover" crossorigin="anonymous" />
					<div class="mt-1 flex gap-1">
						<button type="button" class="round-md flex min-h-[32px] min-w-[32px] items-center justify-center border border-ink-300" aria-label={`Mover foto ${i + 1} antes`} disabled={i === 0} onclick={() => move(i, -1)}><Icon name="ChevronLeft" tamano={16} /></button>
						<button type="button" class="round-md flex min-h-[32px] min-w-[32px] items-center justify-center border border-ink-300" aria-label={`Mover foto ${i + 1} después`} disabled={i === values.length - 1} onclick={() => move(i, 1)}><Icon name="ChevronRight" tamano={16} /></button>
						<button type="button" class="round-md flex min-h-[32px] min-w-[32px] items-center justify-center border border-ink-300" aria-label={`Quitar foto ${i + 1}`} onclick={() => removeAt(i)}><Icon name="X" tamano={16} /></button>
					</div>
				</li>
			{/each}
		</ul>
	{/if}
	{#if values.length < MAX_FOTOS}
		<label class="text-caption text-ink-600" for="fotos-archivos">Elegí imágenes (JPEG/PNG/WebP, hasta 5 MB, máx {MAX_FOTOS})</label>
		<div><Button variant="secondary" onclick={() => fileInput?.click()} disabled={uploading > 0}>Elegir imágenes</Button></div>
		<input id="fotos-archivos" type="file" accept="image/jpeg,image/png,image/webp" multiple onchange={pick} disabled={uploading > 0} class="sr-only" bind:this={fileInput} aria-label="Elegir fotos del dispositivo" />
		<div class="flex items-end gap-2">
			<Input label="O pegá una URL" bind:value={pasted} placeholder="https://…" inputmode="url" />
			<Button variant="secondary" onclick={addPasted} disabled={!pasted.trim()}>Agregar</Button>
		</div>
	{/if}
	{#if uploading > 0}
		<p class="text-caption text-ink-600" aria-live="polite">Subiendo…</p>
	{/if}
	{#if values.length > 0}
		<div><Button variant="secondary" onclick={() => onchange([])}>Quitar todas</Button></div>
	{/if}
</div>
