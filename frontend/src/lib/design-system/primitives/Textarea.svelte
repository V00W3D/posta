<script lang="ts">
	/**
	 * @component Textarea
	 * @description Multilínea sobre Field (label + error asociados por id).
	 *              Acepta cualquier atributo HTML de textarea vía `...rest`
	 *              (rows, maxlength, placeholder, ...).
	 *
	 * @prop {string} value - Valor bindeable.
	 * @prop {string} [label] - Texto del label visible.
	 * @prop {string} [error] - Mensaje de error.
	 */

	import type { HTMLTextareaAttributes } from 'svelte/elements';
	import Field from '$lib/design-system/primitives/Field.svelte';

	interface Props extends HTMLTextareaAttributes {
		value: string;
		label?: string;
		error?: string;
	}

	let {
		value = $bindable(''),
		label,
		error,
		rows = 4,
		required = false,
		...rest
	}: Props = $props();
</script>

<Field {label} {error} required={required ?? false}>
	{#snippet children(id)}
		<textarea
			id={id}
			{rows}
			{required}
			bind:value
			class="field-control resize-y placeholder:text-ink-600/50 focus:border-b-brand focus:border-b-2 focus:outline-none disabled:opacity-50 {error
				? 'field-control-error'
				: ''}"
			{...rest}
		></textarea>
	{/snippet}
</Field>
