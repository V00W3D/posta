<script lang="ts">
/**
 * TYPE: Functional
 * ROLE: Opción radial reutilizable sobre superficie field (DIS-08)
 * RESPONSIBILITY: Una opción de grupo excluyente con label y error
 * MAIN OPERATION: renderiza input radio con borde field-border visible
 */

/**
 * @component Radio
 * @description Radio sobre Field: círculo field de 20px con borde visible.
 *
 * @prop {string} checked - Grupo bindeado (group).
 * @prop {string} value - Valor de esta opción.
 * @prop {string} [label] - Texto del label.
 */
import type { HTMLInputAttributes } from 'svelte/elements';
import Field from '$lib/design-system/primitives/Field.svelte';

type Props = Omit<HTMLInputAttributes, 'type'> & {
	group: string;
	value: string;
	label?: string;
	error?: string;
};

let { group = $bindable(''), value, label, error, ...rest }: Props = $props();
</script>

<Field {label} {error}>
	{#snippet children(id)}
		<input
			{id}
			type="radio"
			bind:group
			{value}
			aria-invalid={error ? 'true' : undefined}
			class="field-radio {error ? 'field-radio-error' : ''}"
			{...rest}
		/>
	{/snippet}
</Field>

<style>
	.field-radio {
		width: 1.25rem;
		height: 1.25rem;
		flex-shrink: 0;
		accent-color: var(--color-brand);
		background-color: var(--color-field);
		border: 1px solid var(--color-field-border);
		cursor: pointer;
	}
	.field-radio-error {
		outline: 2px solid var(--color-danger);
		outline-offset: 1px;
	}
</style>
