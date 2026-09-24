<script lang="ts">
	/**
	 * @component Select
	 * @description Select sobre Field (label + error asociados por id).
	 *              Acepta cualquier atributo HTML de select vía `...rest`.
	 *
	 * @prop {string} value - Valor seleccionado (bindeable).
	 * @prop {{ value: string; label: string }[]} options - Opciones.
	 * @prop {string} [label] - Texto del label visible.
	 * @prop {string} [placeholder] - Opción placeholder deshabilitada.
	 * @prop {string} [error] - Mensaje de error.
	 */

	import type { HTMLSelectAttributes } from 'svelte/elements';
	import Field from '$lib/design-system/primitives/Field.svelte';

	interface Props extends HTMLSelectAttributes {
		value: string;
		options: { value: string; label: string }[];
		label?: string;
		placeholder?: string;
		error?: string;
	}

	let {
		value = $bindable(''),
		options,
		label,
		placeholder,
		error,
		required = false,
		...rest
	}: Props = $props();
</script>

<Field {label} {error} required={required ?? false}>
	{#snippet children(id)}
		<select
			id={id}
			{required}
			bind:value
			class="field-control focus:border-b-brand focus:border-b-2 focus:outline-none {error
				? 'field-control-error'
				: ''}"
			{...rest}
		>
			{#if placeholder}
				<option value="" disabled>{placeholder}</option>
			{/if}
			{#each options as opt (opt.value)}
				<option value={opt.value}>{opt.label}</option>
			{/each}
		</select>
	{/snippet}
</Field>
