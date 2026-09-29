<script lang="ts">
	// TYPE: Functional
	// ROLE: Tarjeta de tienda de una cuenta empresa (rubro/dirección/horario/contacto)
	// RESPONSIBILITY: Presentar los atributos reservados de empresa como ficha de tienda
	// MAIN OPERATION: EmpresaTienda (filtra rubro/dirección/horario/contacto y los muestra)
	/**
	 * @component EmpresaTienda
	 * @description Ficha de tienda de una cuenta empresa: rubro, dirección,
	 *              horario y contacto (claves reservadas de PERF-04). No
	 *              renderiza nada si no hay ninguna de esas claves.
	 * @prop {Array<{clave:string;valor:string}>} atributos - Atributos visibles.
	 */
	interface Props {
		atributos?: Array<{ clave: string; valor: string }>;
	}

	let { atributos = [] }: Props = $props();

	const ORDEN = ['rubro', 'dirección', 'direccion', 'horario', 'contacto'];
	let ficha = $derived(
		ORDEN.flatMap((c) => atributos.filter((a) => a.clave === c)).filter(
			(a) => a.valor.trim() !== ''
		)
	);

	function etiqueta(clave: string): string {
		if (clave === 'direccion' || clave === 'dirección') return 'Dirección';
		return clave.charAt(0).toUpperCase() + clave.slice(1);
	}
</script>

{#if ficha.length > 0}
	<dl class="mt-3 rounded-md border border-ink-300 bg-paper p-3" aria-label="Datos de la tienda">
		{#each ficha as a (a.clave)}
			<div class="flex gap-2 py-0.5 text-body">
				<dt class="shrink-0 font-bold text-ink-900">{etiqueta(a.clave)}:</dt>
				<dd class="min-w-0 break-words text-ink-700">{a.valor}</dd>
			</div>
		{/each}
	</dl>
{/if}
