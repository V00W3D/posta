<script lang="ts">
/**
 * TYPE: Functional
 * ROLE: Casilla reutilizable sobre la superficie field (DIS-08)
 * RESPONSIBILITY: Una casilla accesible con label y error
 * MAIN OPERATION: renderiza input checkbox con borde field-border visible
 */

/**
 * @component Checkbox
 * @description Casilla sobre Field: caja field de 20px con borde field-border.
 *
 * @prop {boolean} checked - Estado bindeado.
 * @prop {string} [label] - Texto del label.
 * @prop {string} [error] - Mensaje de error.
 */
import type { HTMLInputAttributes } from 'svelte/elements';
import Field from '$lib/design-system/primitives/Field.svelte';

type Props = Omit<HTMLInputAttributes, 'type' | 'checked'> & {
	checked: boolean;
	label?: string;
	error?: string;
	/** Etiqueta al lado de la caja en la misma fila (ej. Recordarme). */
	inline?: boolean;
};

let { checked = $bindable(false), label, error, required = false, inline = false, ...rest }: Props = $props();
</script>

{#if inline}
	<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-900">
		<input
			type="checkbox"
			bind:checked
			{required}
			aria-invalid={error ? 'true' : undefined}
			aria-label={label}
			class="field-checkbox round-sm {error ? 'field-checkbox-error' : ''}"
			{...rest}
		/>
		<span>{label}</span>
	</label>
	{#if error}<p class="mt-1 text-caption text-danger">{error}</p>{/if}
{:else}
<Field {label} {error} required={required ?? false}>
	{#snippet children(id)}
		<input
			{id}
			type="checkbox"
			bind:checked
			{required}
			aria-invalid={error ? 'true' : undefined}
			class="field-checkbox round-sm {error ? 'field-checkbox-error' : ''}"
			{...rest}
		/>
	{/snippet}
</Field>
{/if}

<style>
	/* Casilla con superficie propia: fondo field, borde completo visible. */
	.field-checkbox {
		appearance: none;
		width: 1.25rem;
		height: 1.25rem;
		flex-shrink: 0;
		background-color: var(--color-field);
		border: 1.5px solid var(--color-field-border);
		cursor: pointer;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);
	}
	.field-checkbox:hover {
		border-color: var(--color-field-border-hover);
	}
	.field-checkbox:checked {
		background-color: var(--color-brand);
		border-color: var(--color-brand);
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%2317103f' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 10.5l3.2 3.2L15 6.8'/%3E%3C/svg%3E");
		background-position: center;
		background-repeat: no-repeat;
		background-size: 100%;
	}
	:global(:root[data-tema='claro']) .field-checkbox:checked {
		background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='none' stroke='%23f7f4ff' stroke-width='2.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M5 10.5l3.2 3.2L15 6.8'/%3E%3C/svg%3E");
	}
	.field-checkbox:focus-visible {
		outline: 2px solid var(--color-brand);
		outline-offset: 2px;
	}
	.field-checkbox-error {
		outline: 2px solid var(--color-danger);
		outline-offset: 1px;
	}
</style>
