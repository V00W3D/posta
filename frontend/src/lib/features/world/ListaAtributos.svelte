<script lang="ts">
	// TYPE: Functional
	// ROLE: Lista de lectura de atributos visibles del perfil
	// RESPONSIBILITY: Presentar pares clave/valor visibles en perfil y ajustes sin duplicar
	// MAIN OPERATION: ListaAtributos (renderiza la lista compartida por perfil y ajustes)
	/**
	 * @component ListaAtributos
	 * @description Lista de lectura de atributos visibles (UI-13): la misma
	 *              en el perfil público y en la vista previa de ajustes.
	 *              La edición vive en MisDatos; acá no hay inputs.
	 * @prop {Array<{clave:string;valor:string}>} atributos - Pares visibles.
	 * @prop {string} etiqueta - Texto aria de la lista.
	 */
	interface Props {
		atributos?: Array<{ clave: string; valor: string }>;
		etiqueta?: string;
		vacio?: string | null;
	}

	let { atributos = [], etiqueta = 'Sobre mí', vacio = null }: Props = $props();
</script>

{#if atributos.length > 0}
	<dl class="rounded-md border border-ink-300 bg-paper-raised p-4" aria-label={etiqueta}>
		{#each atributos as a (a.clave)}
			<div class="flex gap-2 border-b border-ink-200 py-2 last:border-0">
				<dt class="w-32 shrink-0 font-bold break-words text-body text-ink-900">{a.clave}</dt>
				<dd class="min-w-0 flex-1 break-words text-body text-ink-700">{a.valor}</dd>
			</div>
		{/each}
	</dl>
{:else if vacio}
	<p class="text-center text-body text-ink-600">{vacio}</p>
{/if}
