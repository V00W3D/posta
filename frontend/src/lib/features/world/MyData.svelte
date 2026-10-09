<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component MyData
	 * @description Editor de datos propios: foto, bio de 280 y datos
	 * extra (el set completo va con PUT /cuenta/atributos).
	 * @prop {boolean} open - Modal abierto.
	 * @prop {() => void} onclose - Cierra sin guardar.
	 * @prop {() => void} onguardado - Tras guardar bien (recarga ciudad).
	 */
	import { createAction, createResource } from '$lib/core/async.svelte';
	import { worldApi } from '$lib/features/world/api';
	import { safeUrl } from '$lib/utils/format';
	import { validateBio, validatePhoto } from '$lib/utils/validation';
	import { MAX_ATTRIBUTES, type AttributeEdit } from '$lib/features/world/attributes';
	import { checkAttributeSet } from '../../contracts/schemas.ts';
	import { ACCOUNT_LIMITS, ATTRIBUTE_LIMITS } from '../../contracts/limits.ts';
	import { isFieldError } from '../../contracts/errors.ts';
	import { toast } from '$lib/stores/toast.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Avatar from '$lib/design-system/primitives/Avatar.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import { session } from '$lib/stores/session.svelte';

	type Props = {
		open: boolean;
		onclose: () => void;
		onguardado?: () => void;
	};

	let { open, onclose, onguardado }: Props = $props();

	const mios = createResource(worldApi.myAttributes);
	const myPhoto = createResource(worldApi.myPhoto);
	const miBio = createResource(worldApi.miBio);
	let rows: AttributeEdit[] = $state([]);
	// Claves apariencia_* son ajustes (se editan en Ajustes): se ocultan pero se
	// preservan para re-anexarlas al guardar (PUT reemplaza el set completo).
	let hidden: AttributeEdit[] = $state([]);
	let photo: string = $state('');
	let bio: string = $state('');

	// Propósito: clona lo del backend al abrir para editar sin mutar caché.
	// Falla si: el backend cae y se edita en vacío (se avisa y no se pisa).
	$effect(() => {
		if (open) {
			mios.load();
			myPhoto.load();
			miBio.load();
		}
	});
	$effect(() => {
		const miosData = mios.getData();
		if (miosData) {
			hidden = miosData.filter((a) => a.clave.startsWith('apariencia_')).map((a) => ({ ...a }));
			rows = miosData.filter((a) => !a.clave.startsWith('apariencia_')).map((a) => ({ ...a }));
		}
	});
	$effect(() => {
		const photoData = myPhoto.getData();
		if (photoData) photo = photoData['foto_url'] ?? '';
	});
	$effect(() => {
		const bioData = miBio.getData();
		if (bioData) bio = bioData.bio ?? '';
	});
	let photoPreview = $derived(safeUrl(photo.trim()));
	let bioLargo = $derived(bio.trim().length);

	const agregar = () => {
		if (rows.length >= MAX_ATTRIBUTES) {
			toast.show('error', `Como mucho ${MAX_ATTRIBUTES} datos`);
			return;
		}
		rows = [...rows, { clave: '', valor: '', visible: true }];
	}

	const removeItem = (i: number) => {
		rows = rows.filter((_, j) => j !== i);
	}

	const saveAll = createAction((items: AttributeEdit[]) => worldApi.saveAttributes(items), {
		ok: 'Tus datos quedaron guardados',
		fallback: 'No se pudieron guardar tus datos',
		onDone: () => {
			onguardado?.();
			onclose();
		}
	});

	const handleSubmit = (e: SubmitEvent) => {
		e.preventDefault();
		const items = [...rows, ...hidden];
		const malPhoto = validatePhoto(photo || undefined);
		if (malPhoto) {
			toast.show('error', malPhoto);
			return;
		}
		// Valida con el esquema compartido (misma regla y campo que la API).
		try {
			checkAttributeSet(items);
		} catch (err) {
			toast.show('error', isFieldError(err) ? `${err.field}: ${err.message}` : 'Revisá tus datos');
			return;
		}
		saveAll.run(items);
	}

	// Propósito: guarda solo la foto (PATCH /cuenta/foto).
	// Si falla, la foto anterior queda intacta en el backend.
	const savePhotoAction = createAction((url: string) => worldApi.savePhoto(url), {
		ok: 'Tu foto quedó guardada',
		fallback: caida('guardar tu foto'),
		onDone: () => onguardado?.()
	});

	// Propósito: guarda solo la bio (PATCH /cuenta/bio, máx 280;
	// vacía la borra). Si falla, la bio anterior queda intacta.
	const saveBio = createAction((text: string) => worldApi.saveBio(text), {
		ok: 'Tu bio quedó guardada',
		fallback: caida('guardar tu bio'),
		onDone: () => onguardado?.()
	});
</script>

<Modal {open} title="Mis datos" {onclose}>
	{#if mios.getLoading()}
		<p class="text-body text-ink-600">Trayendo tus datos…</p>
	{:else if mios.getError()}
		<p class="text-body text-danger">{mios.getError()}</p>
		<Button variant="secondary" onclick={() => mios.reload()}>Reintentar</Button>
	{:else}
		<form onsubmit={handleSubmit} class="space-y-3">
			<div class=" border border-ink-300 p-2">
				<Input
					label="Mi foto (URL)"
					bind:value={photo}
					maxlength={ACCOUNT_LIMITS.foto.max}
					placeholder="https://…"
					inputmode="url"
				/>
				{#if photoPreview}
					<div class="mt-2">
						<Avatar username={session.getUsername()} fotoUrl={photoPreview} tamano={64} />
					</div>
				{/if}
				<Button
					variant="secondary"
					onclick={() => {
						const mal = validatePhoto(photo || undefined);
						if (mal) {
							toast.show('error', mal);
							return;
						}
						savePhotoAction.run(photo.trim());
					}}
					loading={savePhotoAction.getPending()}
					disabled={savePhotoAction.getPending()}
				>
					{savePhotoAction.getPending() ? 'Guardando foto…' : 'Guardar foto'}
				</Button>
			</div>
			<div class=" border border-ink-300 p-2">
				<label class="field-label" for="misdatos-bio">Mi bio</label>
				<textarea
					id="misdatos-bio"
					bind:value={bio}
					maxlength={ACCOUNT_LIMITS.bio.max}
					rows={3}
					placeholder="Contá quién sos en una línea…"
					class="field-control resize-y placeholder:text-ink-600/50"
				></textarea>
				<div class="mt-1 flex items-center justify-between gap-2">
					<p class="text-caption text-ink-600">{bioLargo}/280</p>
					<Button
						variant="secondary"
						onclick={() => {
							const mal = validateBio(bio);
							if (mal) {
								toast.show('error', mal);
								return;
							}
							saveBio.run(bio.trim());
						}}
						loading={saveBio.getPending()}
						disabled={saveBio.getPending()}
					>
						{saveBio.getPending() ? 'Guardando bio…' : 'Guardar bio'}
					</Button>
				</div>
			</div>
			<p class="text-caption text-ink-600">
				Contá lo que quieras mostrar en tu perfil ({rows.length}/{MAX_ATTRIBUTES}). Lo
				marcado como visible lo ve toda la gente.
			</p>
			{#each rows as f, i (i)}
				<fieldset class=" border border-ink-300 p-2">
					<legend class="px-1 text-caption font-bold text-ink-700">Dato {i + 1}</legend>
					<div class="grid grid-cols-2 gap-2">
						<Input label="Dato" bind:value={f.clave} maxlength={ATTRIBUTE_LIMITS.clave.max} required placeholder="Ej.: comida favorita" />
						<Input label="Respuesta" bind:value={f.valor} maxlength={ATTRIBUTE_LIMITS.valor.max} required placeholder="Ej.: guiso" />
					</div>
					<p class="mt-1 text-caption text-ink-600">{f.clave.trim().length}/30 · {f.valor.trim().length}/30</p>
					<label class="mt-2 flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-700">
						<input type="checkbox" bind:checked={f.visible} class="h-5 w-5 accent-brand" />
						Visible en tu perfil
					</label>
					<button
						type="button"
						class="cursor-pointer text-caption font-bold underline hover:text-brand"
						onclick={() => removeItem(i)}
					>
						Sacar este dato
					</button>
				</fieldset>
			{:else}
				<p class="text-body text-ink-600">Todavía no cargaste ningún dato. Agregá el primero.</p>
			{/each}
			<div class="flex flex-wrap justify-between gap-2">
				<Button variant="secondary" onclick={agregar} disabled={rows.length >= MAX_ATTRIBUTES}>
					Agregar dato
				</Button>
				<div class="flex gap-2">
					<Button variant="secondary" onclick={onclose} disabled={saveAll.getPending()}>Cancelar</Button>
					<Button variant="brand" type="submit" loading={saveAll.getPending()}>
						{saveAll.getPending() ? 'Guardando…' : 'Guardar'}
					</Button>
				</div>
			</div>
		</form>
	{/if}
</Modal>
