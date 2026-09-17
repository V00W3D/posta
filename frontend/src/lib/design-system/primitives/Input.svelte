<script lang="ts">
	/**
	 * @component Input
	 * @description Input de texto reutilizable con label, error y placeholder.
	 *              Label en versalitas trackeadas (estilo formulario formal /
	 *              dossier), borde recto sin radio grande y foco por
	 *              cambio de borde en vez de "ring" difuso.
	 *
	 * @prop {string} value - Valor bindeado del input.
	 * @prop {string} [label] - Texto del label visible.
	 * @prop {string} [placeholder] - Placeholder del input.
	 * @prop {string} [error] - Mensaje de error (muestra borde rojo + texto).
	 * @prop {'text' | 'number' | 'email' | 'password'} [type='text'] - Tipo HTML.
	 * @prop {boolean} [required=false] - Marca el campo como requerido.
	 */

	interface Props {
		value: string;
		label?: string;
		placeholder?: string;
		error?: string;
		type?: 'text' | 'number' | 'email' | 'password';
		required?: boolean;
		minlength?: number;
		maxlength?: number;
		step?: string;
	}

	let {
		value = $bindable(''),
		label,
		placeholder,
		error,
		type = 'text',
		required = false,
		minlength,
		maxlength,
		step
	}: Props = $props();

	const inputClass =
		'w-full rounded-[var(--radius-xs)] border bg-paper-raised px-3 py-2 text-body text-ink-900 placeholder:text-ink-600/60 transition-colors duration-[var(--transition-fast)] focus:outline-none focus:border-ink-900';
</script>

{#if label}
	<label for={undefined} class="mb-1.5 block">
		<span class="type-kicker">{label}</span>
		{#if required}
			<span class="text-danger">*</span>
		{/if}
	</label>
{/if}

<input
	id={undefined}
	{type}
	{placeholder}
	{required}
	{minlength}
	{maxlength}
	{step}
	bind:value
	class="{inputClass} {error ? 'border-danger' : 'border-ink-300'}"
/>

{#if error}
	<p class="mt-1 text-caption text-danger">{error}</p>
{/if}