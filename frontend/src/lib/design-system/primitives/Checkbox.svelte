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
};

let { checked = $bindable(false), label, error, required = false, ...rest }: Props = $props();
</script>

<Field {label} {error} required={required ?? false}>
	{#snippet children(id)}
		<input
			{id}
			type="checkbox"
			bind:checked
			{required}
			aria-invalid={error ? 'true' : undefined}
			class="field-checkbox {error ? 'field-checkbox-error' : ''}"
			{...rest}
		/>
	{/snippet}
</Field>

<style>
	/* Casilla con superficie propia: fondo field, borde completo visible. */
	.field-checkbox {
		width: 1.25rem;
		height: 1.25rem;
		flex-shrink: 0;
		accent-color: var(--color-brand);
		background-color: var(--color-field);
		border: 1px solid var(--color-field-border);
		border-radius: var(--radius-sm);
		cursor: pointer;
	}
	.field-checkbox-error {
		outline: 2px solid var(--color-danger);
		outline-offset: 1px;
	}
</style>
