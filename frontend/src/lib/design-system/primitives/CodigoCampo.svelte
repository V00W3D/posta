/**
 * @component CodigoCampo
 * @description Código de verificación de 6 casillas (un dígito cada una).
 *   Solo acepta dígitos; al completar llama `alCompletar` con el código.
 *
 * @prop {string} valor - Código bindeable (dígitos).
 * @prop {string} [label] - Texto visible.
 * @prop {string} [error] - Mensaje de error.
 */
import Field from '$lib/design-system/primitives/Field.svelte';
import { LARGO_CODIGO, codigoCompleto, normalizarCodigo } from './campo-formulario';

interface Props {
	valor: string;
	label?: string;
	error?: string;
	ayuda?: string;
	alCompletar?: (codigo: string) => void;
}

let { valor = $bindable(''), label = 'Código', error, ayuda, alCompletar }: Props = $props();

// Propósito: seis inputs de un dígito; pegar reparte, borrar retrocede.
// Si falla, el código no se puede ingresar con teclado ni lector.
let digitos = $state<string[]>(Array(LARGO_CODIGO).fill(''));
let cajas: HTMLInputElement[] = $state([]);

function sincronizar(nuevo: string) {
	const limpio = normalizarCodigo(nuevo);
	digitos = Array.from({ length: LARGO_CODIGO }, (_, i) => limpio[i] ?? '');
	valor = limpio;
	if (codigoCompleto(limpio)) alCompletar?.(limpio);
}

function alEscribir(i: number, texto: string) {
	const d = normalizarCodigo(texto).slice(-1);
	const actual = [...digitos];
	actual[i] = d;
	sincronizar(actual.join(''));
	if (d) cajas[i + 1]?.focus();
}

function alPegar(e: ClipboardEvent) {
	e.preventDefault();
	sincronizar(e.clipboardData?.getData('text') ?? '');
	cajas[Math.min(valor.length, LARGO_CODIGO - 1)]?.focus();
}

function alTecla(i: number, e: KeyboardEvent) {
	if (e.key === 'Backspace' && !digitos[i]) cajas[i - 1]?.focus();
}
</script>

<Field {label} {error} {ayuda}>
	{#snippet children(id)}
		<div
			id={id}
			role="group"
			aria-label={label}
			class="flex gap-2"
			onpaste={alPegar}
		>
			{#each digitos as d, i (i)}
				<input
					bind:this={cajas[i]}
					type="text"
					inputmode="numeric"
					autocomplete={i === 0 ? 'one-time-code' : 'off'}
					maxlength={1}
					value={d}
					aria-label="Dígito {i + 1} de {LARGO_CODIGO}"
					oninput={(e) => alEscribir(i, e.currentTarget.value)}
					onkeydown={(e) => alTecla(i, e)}
					class="field-control h-[44px] w-[44px] text-center text-lg"
				/>
			{/each}
		</div>
	{/snippet}
</Field>
