<script lang="ts">
/**
 * TYPE: Functional
 * ROLE: Interruptor accesible con role switch (DIS-08)
 * RESPONSIBILITY: Un interruptor que anuncia su estado por aria-checked
 * MAIN OPERATION: renderiza button role=switch con estado bindeado
 */

/**
 * @component Switch
 * @description Interruptor sobre superficie field; anuncia estado por aria-checked.
 *
 * @prop {boolean} checked - Estado bindeado.
 * @prop {string} [label] - Texto visible junto al interruptor.
 */
import type { HTMLButtonAttributes } from 'svelte/elements';

type Props = Omit<HTMLButtonAttributes, 'role' | 'aria-checked'> & {
	checked: boolean;
	label?: string;
	onToggle?: (next: boolean) => void;
};

let { checked = $bindable(false), label, onToggle, ...rest }: Props = $props();

// Propósito: alterna el estado; si falla el click no cambia (sin efecto lateral).
const alternar = (): void => {
	checked = !checked;
	onToggle?.(checked);
};
</script>

<button
	type="button"
	role="switch"
	aria-checked={checked}
	aria-label={label}
	onclick={alternar}
	class="field-switch round-full"
	data-encendido={checked}
	{...rest}
>
	<span class="field-switch-bolita round-full" aria-hidden="true"><span class="field-switch-nudo round-full" aria-hidden="true"></span></span>
	{#if label}<span class="text-caption">{label}</span>{/if}
</button>

<style>
	.field-switch {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		cursor: pointer;
		background: var(--color-field);
		border: 1px solid var(--color-field-border);
		
		padding: 0.25rem 0.75rem 0.25rem 0.25rem;
	}
	.field-switch-bolita {
		width: 2rem;
		height: 1.25rem;
		background: var(--color-ink-300);
		
		position: relative;
		transition: background-color var(--duration-fast) var(--ease-out);
	}
	.field-switch-nudo {
		position: absolute;
		top: 2px;
		left: 2px;
		width: 1rem;
		height: 1rem;
		background: var(--color-ink-900);
		transition: transform var(--duration-fast) var(--ease-out);
	}
	.field-switch[data-encendido='true'] .field-switch-bolita {
		background: var(--color-brand);
	}
	.field-switch[data-encendido='true'] .field-switch-nudo {
		transform: translateX(0.75rem);
	}
</style>
