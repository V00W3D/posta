<!--
TYPE: Functional
ROLE: Sección 01 Contenido del alta de postas
RESPONSIBILITY: Campos de contenido + plantilla de la categoría
MAIN OPERATION: Edita los campos vía binds; avisa cambio de categoría
-->
<script lang="ts">
	/**
	 * @component PostFormContent
	 * @description Sección 01 del alta: categoría, título, cuerpo, etiqueta,
	 * foto y campos extra de la plantilla. Todo el estado
	 * vive en `PostForm` vía `bind:`; acá solo se dibuja.
	 */
	import { POST_LIMITS, CURRENCIES, type TemplateItem } from '$lib/domain/post';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import Textarea from '$lib/design-system/primitives/Textarea.svelte';
	import { UploadPhoto } from '$lib/features/media';

	type Props = {
		category: string;
		properties: string[];
		onProperties: (next: string[]) => void;
		title: string;
		body: string;
		label: string;
		photo: string;
		groupSlug: string;
		flexPrecio: boolean;
		extras: Record<string, string>;
		esquema: TemplateItem[];
		/** Grupo fijo (publicar como grupo): muestra leyenda en vez del input. */
		groupFixed?: string | null;
	};

	let {
		category = $bindable(''),
		properties,
		onProperties,
		title = $bindable(''),
		body = $bindable(''),
		label = $bindable(''),
		photo = $bindable(''),
		groupSlug = $bindable(''),
		flexPrecio = $bindable(false),
		extras = $bindable({}),
		esquema,
		groupFixed = null
	}: Props = $props();

	/** Etiquetas visibles de las 4 propiedades (PROP-01). */
	const PROPERTY_LABELS: Record<string, string> = {
		'mercado': 'Mercado',
		'ayuda': 'Ayuda',
		'aviso': 'Aviso',
		'dialogo': 'Diálogo'
	};

	/** Activa o desactiva una propiedad (1 a 3). */
	const alternarPropiedad = (p: string): void => {
		if (properties.includes(p)) {
			if (properties.length > 1) onProperties(properties.filter((x) => x !== p));
		} else if (properties.length < 3) {
			onProperties([...properties, p]);
		}
	};

	/** Tipo de input HTML según el kind de la plantilla. */
	const tipoCampo = (kind: string): string => {
		if (kind === 'date') return 'datetime-local';
		if (kind === 'url' || kind === 'image') return 'url';
		return 'text';
	}
</script>

<p class="type-kicker mb-3" id="paso-1">01 — Contenido</p>

<div class="space-y-4" id="paso-2">
	<fieldset>
		<legend class="mb-1.5 text-caption font-medium">Propiedades (1 a 3)</legend>
		<div class="flex flex-wrap gap-2" role="group" aria-label="Propiedades del post">
			{#each Object.keys(PROPERTY_LABELS) as p}
				<button
					type="button"
					aria-pressed={properties.includes(p)}
					onclick={() => alternarPropiedad(p)}
					class="min-h-[44px] cursor-pointer border px-3 text-body font-semibold {properties.includes(p)
						? 'border-ink-900 bg-ink-900 text-white'
						: 'border-field-border bg-field text-ink-900 hover:border-ink-900'}"
				>
					{PROPERTY_LABELS[p]}
				</button>
			{/each}
		</div>
	</fieldset>

	<Input
		label="Título"
		bind:value={title}
		placeholder="Ej.: Bicicleta perdida en la plaza"
		minlength={POST_LIMITS.title.min}
		maxlength={POST_LIMITS.title.max}
		required
	/>

	{#if groupFixed}
		<p class=" bg-ink-100 px-3 py-2 text-body font-bold text-ink-900">
			Se publica como @{groupFixed}
		</p>
	{:else}
		<Input
			label="Publicar como (grupo, opcional)"
			bind:value={groupSlug}
			placeholder="slug-del-grupo (vacío = a mi nombre)"
		/>
	{/if}

	<Textarea
		label="Cuerpo (opcional)"
		bind:value={body}
		maxlength={POST_LIMITS.cuerpo.max}
		rows={4}
		placeholder="Contá los detalles…"
	/>

	<Input label="Tag (opcional)" bind:value={label} placeholder="Ej.: urgente" />

	<Input
		label="Foto URL (opcional, externa o propia /medios/…)"
		bind:value={photo}
		type="text"
		inputmode="url"
		placeholder="https://… o /medios/…"
	/>
	<UploadPhoto value={photo} onchange={(u) => (photo = u)} />

	{#if category === 'venta_oferta'}
		<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-900">
			<input type="checkbox" bind:checked={flexPrecio} class="h-5 w-5 accent-ink-900" />
			Precio charlable
		</label>
	{/if}

	{#if esquema.length > 0}
		<!-- NOTA: el each va sin key y el `{#if}` mira `.length` directo. -->
		<div class="space-y-4 border-t border-ink-200 pt-4">
			<p class="type-kicker">Datos de la categoría</p>
			{#each esquema as renglon}
				{#if renglon.key === 'moneda'}
					<Select
						label={renglon.label_es}
						value={extras[renglon.key] ?? ''}
						onchange={(e) => {
							extras[renglon.key] = (e.currentTarget as HTMLSelectElement | null)?.value ?? '';
						}}
						options={CURRENCIES.map((m) => ({ value: m, label: m }))}
						placeholder={renglon.hint ?? ''}
						required={renglon.required}
					/>
				{:else}
					<Input
						label={renglon.label_es}
						value={extras[renglon.key] ?? ''}
						oninput={(e) => {
							extras[renglon.key] = (e.currentTarget as HTMLInputElement | null)?.value ?? '';
						}}
						type={tipoCampo(renglon.kind)}
						inputmode={renglon.kind === 'url' || renglon.kind === 'image' ? 'url' : undefined}
						placeholder={renglon.hint ?? ''}
						required={renglon.required}
					/>
				{/if}
			{/each}
		</div>
	{/if}
</div>
