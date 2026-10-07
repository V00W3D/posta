<!--
TYPE: Functional
ROLE: Sección 01 Contenido del alta de postas
RESPONSIBILITY: Campos de contenido + plantilla de la categoría
MAIN OPERATION: Edita los campos vía binds; avisa cambio de categoría
-->
<script lang="ts">
	/**
	 * @component PostFormContent
	 * @description Sección 01 del alta: documento por bloques, etiqueta,
	 * grupo y campos extra de la plantilla. Todo el estado
	 * vive en `PostForm` vía `bind:`; acá solo se dibuja.
	 */
	import { CURRENCIES, type TemplateItem } from '$lib/domain/post';
	import type { DocBlock } from '$lib/domain/doc';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import DocEditor from '$lib/features/posts/DocEditor.svelte';

	type Props = {
		category: string;
		properties: string[];
		onProperties: (next: string[]) => void;
		doc: DocBlock[];
		label: string;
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
		doc = $bindable([]),
		label = $bindable(''),
		groupSlug = $bindable(''),
		flexPrecio = $bindable(false),
		extras = $bindable({}),
		esquema,
		groupFixed = null
	}: Props = $props();

	/** Tipo de input HTML según el kind de la plantilla. */
	const tipoCampo = (kind: string): string => {
		if (kind === 'date') return 'datetime-local';
		if (kind === 'url' || kind === 'image') return 'url';
		return 'text';
	}
</script>

<div class="space-y-4">
	<DocEditor bind:doc />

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

	<Input label="Tag (opcional)" bind:value={label} placeholder="Ej.: urgente" />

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
