<script lang="ts">
	/**
	 * @component Select
	 * @description Select reutilizable con label, opciones tipadas y error.
	 *              Mismo tratamiento visual que Input.svelte: label en
	 *              versalitas, borde recto, foco por color de borde.
	 *
	 * @prop {string} value - Valor seleccionado (bindeable).
	 * @prop {{ value: string; label: string }[]} options - Lista de opciones.
	 * @prop {string} [label] - Texto del label visible.
	 * @prop {string} [placeholder] - Texto de la opción placeholder (deshabilitada).
	 * @prop {string} [error] - Mensaje de error.
	 * @prop {boolean} [required=false] - Marca el campo como requerido.
	 */

	interface Props {
		value: string;
		options: { value: string; label: string }[];
		label?: string;
		placeholder?: string;
		error?: string;
		required?: boolean;
	}

	let {
		value = $bindable(''),
		options,
		label,
		placeholder,
		error,
		required = false
	}: Props = $props();

	const selectClass =
		'w-full rounded-[var(--radius-xs)] border bg-paper-raised px-3 py-2 text-body text-ink-900 transition-colors duration-[var(--transition-fast)] focus:outline-none focus:border-ink-900';
</script>

{#if label}
	<label for={undefined} class="mb-1.5 block">
		<span class="type-kicker">{label}</span>
		{#if required}
			<span class="text-danger">*</span>
		{/if}
	</label>
{/if}

<select
	{required}
	bind:value
	class="{selectClass} {error ? 'border-danger' : 'border-ink-300'}"
>
	{#if placeholder}
		<option value="" disabled>{placeholder}</option>
	{/if}
	{#each options as opt (opt.value)}
		<option value={opt.value}>{opt.label}</option>
	{/each}
</select>

{#if error}
	<p class="mt-1 text-caption text-danger">{error}</p>
{/if}