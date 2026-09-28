<script lang="ts">
	/**
	 * @component MisDatos
	 * @description Editor de pares clave/valor propios con toggle visible por
	 *              fila; guarda el set completo con PUT /cuenta/atributos.
	 * @prop {boolean} open - Modal abierto.
	 * @prop {() => void} onclose - Cierra sin guardar.
	 * @prop {() => void} onguardado - Tras guardar bien (recarga ciudad).
	 */
	import { createAction, createResource } from '$lib/core/async.svelte';
	import { worldApi } from '$lib/features/world/api';
	import { urlSegura } from '$lib/utils/format';
	import { validateFoto } from '$lib/utils/validation';
	import {
		MAX_ATRIBUTOS,
		normalizarSet,
		validarSetAtributos,
		type AtributoEdit
	} from '$lib/features/world/atributos';
	import { toast } from '$lib/stores/toast.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';

	interface Props {
		open: boolean;
		onclose: () => void;
		onguardado?: () => void;
	}

	let { open, onclose, onguardado }: Props = $props();

	const mios = createResource(worldApi.misAtributos);
	const miFoto = createResource(worldApi.miFoto);
	let filas: AtributoEdit[] = $state([]);
	let foto: string = $state('');

	// Propósito: clona lo del backend al abrir para editar sin mutar caché.
	// Falla si: el backend cae y se edita en vacío (se avisa y no se pisa).
	$effect(() => {
		if (open) {
			mios.load();
			miFoto.load();
		}
	});
	$effect(() => {
		if (mios.data) filas = mios.data.map((a) => ({ ...a }));
	});
	$effect(() => {
		if (miFoto.data) foto = miFoto.data.foto_url ?? '';
	});
	let fotoVista = $derived(urlSegura(foto.trim()));

	function agregar() {
		if (filas.length >= MAX_ATRIBUTOS) {
			toast.show('error', `Como mucho ${MAX_ATRIBUTOS} datos`);
			return;
		}
		filas = [...filas, { clave: '', valor: '', visible: true }];
	}

	function quitar(i: number) {
		filas = filas.filter((_, j) => j !== i);
	}

	const guardar = createAction((items: AtributoEdit[]) => worldApi.guardarAtributos(items), {
		ok: 'Tus datos quedaron guardados',
		fallback: 'No se pudieron guardar tus datos',
		onDone: () => {
			onguardado?.();
			onclose();
		}
	});

	function enviar(e: SubmitEvent) {
		e.preventDefault();
		const malFoto = validateFoto(foto || undefined);
		if (malFoto) {
			toast.show('error', malFoto);
			return;
		}
		const mal = validarSetAtributos(filas);
		if (mal) {
			toast.show('error', mal);
			return;
		}
		guardar.run(normalizarSet(filas));
	}

	// Propósito: guarda solo la foto (PATCH /cuenta/foto); la tapa del cubo
	// la dibuja. Si falla, la foto anterior queda intacta en el backend.
	const guardarFoto = createAction((url: string) => worldApi.guardarFoto(url), {
		ok: 'Tu foto quedó guardada',
		fallback: 'No se pudo guardar tu foto',
		onDone: () => onguardado?.()
	});
</script>

<Modal {open} title="Mis datos" {onclose}>
	{#if mios.loading}
		<p class="text-body text-ink-600">Trayendo tus datos…</p>
	{:else if mios.error}
		<p class="text-body text-danger">{mios.error}</p>
		<Button variant="secondary" onclick={() => mios.reload()}>Reintentar</Button>
	{:else}
		<form onsubmit={enviar} class="space-y-3">
			<div class="rounded-md border border-ink-300 p-2">
				<Input
					label="Mi foto (URL)"
					bind:value={foto}
					maxlength={500}
					placeholder="https://…"
					inputmode="url"
				/>
				{#if fotoVista}
					<img
						src={fotoVista}
						alt="Vista previa de tu foto"
						class="mt-2 h-16 w-16 rounded-full border border-ink-300 object-cover"
						loading="lazy"
					/>
				{/if}
				<Button
					variant="secondary"
					onclick={() => {
						const mal = validateFoto(foto || undefined);
						if (mal) {
							toast.show('error', mal);
							return;
						}
						guardarFoto.run(foto.trim());
					}}
					loading={guardarFoto.pending}
					disabled={guardarFoto.pending}
				>
					{guardarFoto.pending ? 'Guardando foto…' : 'Guardar foto'}
				</Button>
			</div>
			<p class="text-caption text-ink-600">
				Contá lo que quieras mostrar en el mapa ({filas.length}/{MAX_ATRIBUTOS}). Lo
				marcado como visible lo ve toda la gente.
			</p>
			{#each filas as f, i (i)}
				<fieldset class="rounded-md border border-ink-300 p-2">
					<legend class="px-1 text-caption font-bold text-ink-700">Dato {i + 1}</legend>
					<div class="grid grid-cols-2 gap-2">
						<Input label="Clave" bind:value={f.clave} maxlength={30} required placeholder="Ej.: comida favorita" />
						<Input label="Valor" bind:value={f.valor} maxlength={30} required placeholder="Ej.: guiso" />
					</div>
					<label class="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-700">
						<input type="checkbox" bind:checked={f.visible} class="h-5 w-5 accent-brand" />
						Visible en el mapa
					</label>
					<button
						type="button"
						class="cursor-pointer text-caption font-bold underline hover:text-brand"
						onclick={() => quitar(i)}
					>
						Sacar este dato
					</button>
				</fieldset>
			{:else}
				<p class="text-body text-ink-600">Todavía no cargaste ningún dato. Agregá el primero.</p>
			{/each}
			<div class="flex flex-wrap justify-between gap-2">
				<Button variant="secondary" onclick={agregar} disabled={filas.length >= MAX_ATRIBUTOS}>
					Agregar dato
				</Button>
				<div class="flex gap-2">
					<Button variant="secondary" onclick={onclose} disabled={guardar.pending}>Cancelar</Button>
					<Button variant="brand" type="submit" loading={guardar.pending}>
						{guardar.pending ? 'Guardando…' : 'Guardar'}
					</Button>
				</div>
			</div>
		</form>
	{/if}
</Modal>
