/**
 * @component Interruptor
 * @description Interruptor on/off con role="switch" y aria-checked, para que
 *   los lectores anuncien su estado (CA-DIS-08-02). Mínimo táctil 44 px.
 *
 * @prop {boolean} activado - Estado bindeable.
 * @prop {string} [label] - Texto visible junto al interruptor.
 * @prop {string} [ayuda] - Ayuda debajo.
 */
import Field from '$lib/design-system/primitives/Field.svelte';

interface Props {
	activado: boolean;
	label?: string;
	ayuda?: string;
	required?: boolean;
	disabled?: boolean;
}

let {
	activado = $bindable(false),
	label,
	ayuda,
	required = false,
	disabled = false
}: Props = $props();
</script>

<Field {label} {ayuda} {required}>
	{#snippet children(id)}
		<button
			id={id}
			type="button"
			role="switch"
			aria-checked={activado}
			aria-label={label ?? 'Interruptor'}
			disabled={disabled}
			onclick={() => (activado = !activado)}
			class="flex min-h-[44px] min-w-[44px] items-center rounded-full border p-1 transition-colors {activado
				? 'border-brand bg-brand'
				: 'border-ink-600 bg-plano'}"
		>
			<span
				aria-hidden="true"
				class="block h-6 w-6 rounded-full bg-white shadow transition-transform {activado
					? 'translate-x-5'
					: ''}"
			></span>
		</button>
	{/snippet}
</Field>
