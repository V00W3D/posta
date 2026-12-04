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
	/* El interruptor es el riel y la bolita. Nada de caja: el botón tenía fondo
	   de campo y borde, así que cada switch parecía un input vacío. */
	.field-switch {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 2.75rem;
		cursor: pointer;
		background: transparent;
		border: 0;
		padding: 0;
	}
	.field-switch-bolita {
		position: relative;
		width: 2.5rem;
		height: 1.5rem;
		flex-shrink: 0;
		background: var(--color-ink-300);
		transition: background-color var(--duration-fast) var(--ease-out);
	}
	.field-switch-nudo {
		position: absolute;
		top: 0.125rem;
		left: 0.125rem;
		width: 1.25rem;
		height: 1.25rem;
		background: var(--color-on-brand);
		transition: transform var(--duration-fast) var(--ease-out);
	}
	.field-switch[data-encendido='true'] .field-switch-bolita {
		background: var(--color-brand);
	}
	.field-switch[data-encendido='true'] .field-switch-nudo {
		transform: translateX(1rem);
	}
</style>
