<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component MyData
	 * @description Datos extra del perfil (comida favorita, cumpleaños, oficio…).
	 * Se agregan desde un catálogo con icono y se completan en el mismo lugar.
	 * La foto y la bio viven en «Mi cuenta»: acá no se repiten.
	 * @prop {boolean} open - Modal abierto.
	 * @prop {() => void} onclose - Cierra sin guardar.
	 * @prop {() => void} onguardado - Tras guardar bien (recarga ciudad).
	 */
	import { createAction, createResource } from '$lib/nucleo/async.svelte';
	import { worldApi } from '$lib/features/mundo/api';
	import { MAX_ATTRIBUTES, type AttributeEdit } from '$lib/features/mundo/logic';
	import { checkAttributeSet } from '../../contracts/schemas.ts';
	import { ATTRIBUTE_LIMITS } from '../../contracts/limits.ts';
	import { isFieldError } from '../../contracts/errors.ts';
	import { toast } from '$lib/stores.svelte';
	import Modal from '$lib/diseno/primitives/Modal.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import Input from '$lib/diseno/primitives/Input.svelte';
	import Icon, { type IconName } from '$lib/diseno/primitives/Icon.svelte';

	type Props = { open: boolean; onclose: () => void; onguardado?: () => void };
	let { open, onclose, onguardado }: Props = $props();

	/** Datos que la gente suele cargar, cada uno con su icono. */
	const CATALOGO: Array<{ clave: string; icono: IconName }> = [
		{ clave: 'Comida favorita', icono: 'Heart' },
		{ clave: 'Cumpleaños', icono: 'CalendarDays' },
		{ clave: 'Oficio', icono: 'Wrench' },
		{ clave: 'Zona', icono: 'MapPin' },
		{ clave: 'Música', icono: 'Music' },
		{ clave: 'Mascota', icono: 'HandHeart' },
		{ clave: 'Pasatiempo', icono: 'Dices' },
		{ clave: 'Otro', icono: 'Tag' }
	];

	const iconoDe = (clave: string): IconName =>
		CATALOGO.find((c) => c.clave.toLowerCase() === clave.trim().toLowerCase())?.icono ?? 'Tag';

	const mios = createResource(worldApi.myAttributes);
	let rows: AttributeEdit[] = $state([]);
	// Claves apariencia_* son ajustes (se editan en Ajustes): se ocultan pero se
	// preservan para re-anexarlas al guardar (PUT reemplaza el set completo).
	let ocultos: AttributeEdit[] = $state([]);
	let eligiendo = $state(false);

	// Propósito: clona lo del backend al abrir para editar sin mutar caché.
	$effect(() => {
		if (open) {
			mios.load();
			eligiendo = false;
		}
	});
	$effect(() => {
		const miosData = mios.getData();
		if (miosData) {
			ocultos = miosData.filter((a) => a.clave.startsWith('apariencia_')).map((a) => ({ ...a }));
			rows = miosData.filter((a) => !a.clave.startsWith('apariencia_')).map((a) => ({ ...a }));
		}
	});

	const libres = $derived(CATALOGO.filter((c) => !rows.some((r) => r.clave.toLowerCase() === c.clave.toLowerCase())));

	const agregar = (clave: string): void => {
		if (rows.length >= MAX_ATTRIBUTES) {
			toast.show('error', `Como mucho ${MAX_ATTRIBUTES} datos`);
			return;
		}
		rows = [...rows, { clave: clave === 'Otro' ? '' : clave, valor: '', visible: true }];
		eligiendo = false;
	};

	const quitar = (i: number): void => {
		rows = rows.filter((_, j) => j !== i);
	};

	const guardar = createAction((items: AttributeEdit[]) => worldApi.saveAttributes(items), {
		ok: 'Tus datos quedaron guardados',
		fallback: 'No se pudieron guardar tus datos',
		onDone: () => {
			onguardado?.();
			onclose();
		}
	});

	const enviar = (e: SubmitEvent): void => {
		e.preventDefault();
		const items = [...rows, ...ocultos];
		try {
			checkAttributeSet(items);
		} catch (err) {
			toast.show('error', isFieldError(err) ? `${err.field}: ${err.message}` : caida('guardar tus datos'));
			return;
		}
		guardar.run(items);
	};
</script>

<Modal {open} title="Datos de mi perfil" ancho="panoramica" {onclose}>
	{#if mios.getLoading()}
		<p class="text-body text-ink-600">Trayendo tus datos…</p>
	{:else if mios.getError()}
		<p class="text-body text-danger">{mios.getError()}</p>
		<Button variant="secondary" onclick={() => mios.reload()}>Reintentar</Button>
	{:else}
		<form id="datos-perfil" onsubmit={enviar}>
			<p class="text-caption text-ink-600">Lo que cargues acá se ve en tu perfil si lo marcás visible. {rows.length}/{MAX_ATTRIBUTES}.</p>

			{#if rows.length > 0}
				<ul class="mt-3 grid gap-2 sm:grid-cols-2">
					{#each rows as f, i (i)}
						<li class="round-md border border-ink-200 bg-paper p-3">
							<div class="flex items-center gap-2">
								<span class="text-ink-600"><Icon name={iconoDe(f.clave)} tamano={20} /></span>
								{#if CATALOGO.some((c) => c.clave.toLowerCase() === f.clave.toLowerCase()) && f.clave}
									<p class="min-w-0 flex-1 truncate font-bold text-ink-900">{f.clave}</p>
								{:else}
									<div class="min-w-0 flex-1">
										<Input label="Dato" bind:value={f.clave} maxlength={ATTRIBUTE_LIMITS.clave.max} required placeholder="Ej.: comida favorita" />
									</div>
								{/if}
								<button
									type="button"
									class="ml-auto inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center round-md text-ink-600 hover:bg-ink-100 hover:text-danger"
									aria-label="Quitar {f.clave || 'dato'}"
									onclick={() => quitar(i)}><Icon name="Trash" tamano={16} /></button
								>
							</div>
							<div class="mt-2">
								<Input bind:value={f.valor} maxlength={ATTRIBUTE_LIMITS.valor.max} required placeholder="Tu respuesta" />
							</div>
							<label class="mt-2 flex min-h-9 cursor-pointer items-center gap-2 text-caption text-ink-700">
								<input type="checkbox" bind:checked={f.visible} class="h-4 w-4 accent-brand" />
								Visible en mi perfil
							</label>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-3 text-body text-ink-600">No cargaste datos todavía.</p>
			{/if}

			{#if eligiendo}
				<div class="round-md mt-3 border border-ink-200 p-3">
					<p class="font-bold text-ink-900">¿Qué querés contar?</p>
					<div class="mt-2 flex flex-wrap gap-2">
						{#each libres as c (c.clave)}
							<button
								type="button"
								class="round-md inline-flex min-h-11 cursor-pointer items-center gap-2 border border-ink-300 px-3 text-body font-semibold text-ink-800 hover:border-brand hover:text-brand"
								onclick={() => agregar(c.clave)}
							>
								<Icon name={c.icono} tamano={16} /> {c.clave}
							</button>
						{/each}
					</div>
				</div>
			{:else}
				<div class="mt-3">
					<Button variant="secondary" size="sm" type="button" onclick={() => (eligiendo = true)} disabled={rows.length >= MAX_ATTRIBUTES}>
						Agregar dato
					</Button>
				</div>
			{/if}
		</form>
	{/if}

	{#snippet pie()}
		<div class="flex justify-end gap-2">
			<Button variant="secondary" onclick={onclose} disabled={guardar.getPending()}>Cancelar</Button>
			<Button variant="brand" type="submit" form="datos-perfil" loading={guardar.getPending()} disabled={guardar.getPending()}>
				{guardar.getPending() ? 'Guardando…' : 'Guardar'}
			</Button>
		</div>
	{/snippet}
</Modal>
