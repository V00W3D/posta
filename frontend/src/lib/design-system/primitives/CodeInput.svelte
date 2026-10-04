<script lang="ts">
/**
 * TYPE: Functional
 * ROLE: Seis casillas de código de verificación sobre field (DIS-08)
 * RESPONSIBILITY: Un código de N dígitos repartido en casillas field
 * MAIN OPERATION: reparte el pegado y avanza el foco entre casillas
 */

/**
 * @component CodeInput
 * @description N casillas field de un dígito; pega repartiendo y avanza solo.
 *
 * @prop {string} value - Código completo bindeado.
 * @prop {number} [digitos=6] - Cantidad de casillas.
 * @prop {string} [label] - Texto del label.
 * @prop {string} [error] - Mensaje de error.
 */

let {
	value = $bindable(''),
	digitos = 6,
	label = 'Código',
	error,
	required = false
}: {
	value: string;
	digitos?: number;
	label?: string;
	error?: string;
	required?: boolean;
} = $props();

// Propósito: reparte dígitos en casillas field; si falla queda lo válido.
let cajas: HTMLInputElement[] = $state([]);
const partes = $derived(
	Array.from({ length: digitos }, (_, i) => value[i] ?? '').map((c) => (/^\d$/.test(c) ? c : ''))
);

const escribir = (i: number, text: string): void => {
	const digs = text.replace(/\D/g, '').slice(0, digitos - i);
	if (!digs) return;
	const arr = partes.slice();
	for (let k = 0; k < digs.length; k += 1) arr[i + k] = digs[k];
	value = arr.join('');
	const siguiente = Math.min(i + digs.length, digitos - 1);
	cajas[siguiente]?.focus();
	cajas[siguiente]?.select();
};

const handleBackspace = (i: number, tecla: string): void => {
	if (tecla !== 'Backspace' || partes[i] !== '') return;
	const arr = partes.slice();
	arr[i - 1] = '';
	value = arr.join('');
	cajas[i - 1]?.focus();
};
</script>

<fieldset>
	<legend class="mb-1.5 block text-body font-semibold">
		{label}{#if required}<span class="text-danger">*</span>{/if}
	</legend>
	<div class="flex gap-2" role="group" aria-label={label}>
		{#each partes as parte, i (i)}
			<input
				bind:this={cajas[i]}
				value={parte}
				inputmode="numeric"
				autocomplete={i === 0 ? 'one-time-code' : 'off'}
				maxlength={1}
				{required}
				aria-invalid={error ? 'true' : undefined}
				aria-label={`Dígito ${i + 1} de ${digitos}`}
				oninput={(e) => escribir(i, e.currentTarget.value)}
				onkeydown={(e) => handleBackspace(i, e.key)}
				class="field-control field-code {error ? 'field-control-error' : ''}"
			/>
		{/each}
	</div>
	{#if error}<p role="alert" class="mt-1 text-caption text-danger">{error}</p>{/if}
</fieldset>

<style>
	.field-code {
		width: 2.75rem;
		height: 2.75rem;
		text-align: center;
		padding: 0;
	}
</style>
