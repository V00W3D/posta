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
		/** Crece con el contenido hasta 8 líneas. */
		autoajustable?: boolean;
	}

	let {
		value = $bindable(''),
		label,
		error,
		rows = 4,
		required = false,
		autoajustable = false,
		...rest
	}: Props = $props();

	// Propósito: el área crece con el contenido hasta 8 líneas (card DIS-08).
	// Si falla, el texto largo queda con scroll interno prematuro.
	let caja: HTMLTextAreaElement | undefined = $state();
	function autoajustar() {
		if (!autoajustable || !caja) return;
		caja.style.height = 'auto';
		const linea = parseFloat(getComputedStyle(caja).lineHeight || '24');
		caja.style.height = Math.min(caja.scrollHeight, linea * 8) + 'px';
	}
	$effect(() => {
		void value;
		autoajustar();
	});
</script>

<Field {label} {error} required={required ?? false}>
	{#snippet children(id)}
		<textarea
			bind:this={caja}
			{id}
			{rows}
			{required}
			bind:value
			class="field-control resize-y placeholder:text-ink-600/50 focus:border-b-2 focus:border-b-brand disabled:opacity-50 {error
				? 'field-control-error'
				: ''}"
			{...rest}></textarea>
	{/snippet}
</Field>
