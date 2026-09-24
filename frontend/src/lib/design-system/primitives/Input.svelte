<script lang="ts">
	/**
	 * @component Input
	 * @description Input de texto sobre Field (label + error asociados por id).
	 *              Acepta cualquier atributo HTML de input vía `...rest`
	 *              (minlength, maxlength, step, ...).
	 *
	 * @prop {string} value - Valor bindeado del input.
	 * @prop {string} [label] - Texto del label visible.
	 * @prop {string} [error] - Mensaje de error.
	 */

	import type { HTMLInputAttributes } from 'svelte/elements';
	import Field from '$lib/design-system/primitives/Field.svelte';

	interface Props extends HTMLInputAttributes {
		value: string;
		label?: string;
		error?: string;
	}

	let {
		value = $bindable(''),
		label,
		error,
		type = 'text',
		required = false,
		...rest
	}: Props = $props();
</script>

<Field {label} {error} required={required ?? false}>
	{#snippet children(id)}
		<input
			id={id}
			{type}
			{required}
			bind:value
			class="field-control placeholder:text-ink-600/50 focus:border-b-brand focus:border-b-2 focus:outline-none {error
				? 'field-control-error'
				: ''}"
			{...rest}
		/>
	{/snippet}
</Field>
