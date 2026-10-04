<script lang="ts">
	// TYPE: Functional
	// ROLE: Lista de lectura de attributes visibles del perfil
	// RESPONSIBILITY: Presentar pares clave/valor visibles en perfil y ajustes sin duplicar
	// MAIN OPERATION: AttributeList (renderiza la lista compartida por perfil y ajustes)
	/**
	 * @component AttributeList
	 * @description Lista de lectura de attributes visibles (UI-13): la misma
	 *              en el perfil público y en la vista previa de ajustes.
	 *              La edición vive en MyData; acá no hay inputs.
	 * @prop {Array<{clave:string;valor:string}>} attributes - Pares visibles.
	 * @prop {string} label - Texto aria de la lista.
	 */
	type Props = {
		attributes?: Array<{ clave: string; valor: string }>;
		label?: string;
		vacio?: string | null;
	};

	let { attributes = [], label = 'Sobre mí', vacio = null }: Props = $props();
</script>

{#if attributes.length > 0}
	<dl class="rounded-md border border-ink-300 bg-paper-raised p-4" aria-label={label}>
		{#each attributes as a (a.clave)}
			<div class="flex gap-2 border-b border-ink-200 py-2 last:border-0">
				<dt class="w-32 shrink-0 font-bold break-words text-body text-ink-900">{a.clave}</dt>
				<dd class="min-w-0 flex-1 break-words text-body text-ink-700">{a.valor}</dd>
			</div>
		{/each}
	</dl>
{:else if vacio}
	<p class="text-center text-body text-ink-600">{vacio}</p>
{/if}
