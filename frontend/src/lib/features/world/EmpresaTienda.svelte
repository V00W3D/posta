<script lang="ts">
	// TYPE: Functional
	// ROLE: Tarjeta de tienda de una cuenta empresa (rubro/dirección/horario/contacto)
	// RESPONSIBILITY: Presentar los atributos reservados de empresa como ficha de tienda
	// MAIN OPERATION: EmpresaTienda (filtra rubro/dirección/horario/contacto y los muestra)
	import { indiceLineaHoy, urlMapaPara } from './tienda';
	/**
	 * @component EmpresaTienda
	 * @description Ficha de tienda de una cuenta empresa (UI-46): rubro, dirección
	 *              con enlace al mapa, horario con la línea de hoy resaltada y
	 *              contacto (claves reservadas de PERF-04). No renderiza nada si
	 *              no hay ninguna de esas claves.
	 * @prop {Array<{clave:string;valor:string}>} atributos - Atributos visibles.
	 * @prop {Date} hoy - Fecha para resaltar el horario de hoy.
	 */
	type Props = {
		atributos?: Array<{ clave: string; valor: string }>;
		hoy?: Date;
	};

	let { atributos = [], hoy = new Date() }: Props = $props();

	const ORDEN = ['rubro', 'dirección', 'direccion', 'horario', 'contacto'];
	let ficha = $derived(
		ORDEN.flatMap((c) => atributos.filter((a) => a.clave === c)).filter(
			(a) => a.valor.trim() !== ''
		)
	);

	const etiqueta = (clave: string): string => {
		if (clave === 'direccion' || clave === 'dirección') return 'Dirección';
		return clave.charAt(0).toUpperCase() + clave.slice(1);
	}

	const esDireccion = (clave: string): boolean => {
		return clave === 'direccion' || clave === 'dirección';
	}

	const esHorario = (clave: string): boolean => {
		return clave === 'horario';
	}

	// Propósito: la tarjeta resalta solo la línea del horario de hoy (UI-46).
	let lineaHoy = $derived.by(() => {
		const h = ficha.find((a) => esHorario(a.clave))?.valor ?? null;
		return indiceLineaHoy(h, hoy);
	});
	let urlMapa = $derived(urlMapaPara(ficha.find((a) => esDireccion(a.clave))?.valor ?? null));
</script>

{#if ficha.length > 0}
	<dl class="mt-3 rounded-md border border-ink-300 bg-paper p-3" aria-label="Datos de la tienda">
		{#each ficha as a (a.clave)}
			<div class="flex gap-2 py-0.5 text-body">
				<dt class="shrink-0 font-bold text-ink-900">{etiqueta(a.clave)}:</dt>
				{#if esDireccion(a.clave) && urlMapa}
					<dd class="min-w-0 break-words text-ink-700">
						<a class="font-bold underline hover:text-brand" href={urlMapa}>{a.valor}</a>
					</dd>
				{:else if esHorario(a.clave) && lineaHoy >= 0}
					<dd class="min-w-0 break-words text-ink-700">
						{#each a.valor.split('\n') as linea, i (i)}
							<p class={i === lineaHoy ? 'font-bold text-ink-900' : ''}>
								{linea}{i === lineaHoy ? ' · Hoy' : ''}
							</p>
						{/each}
					</dd>
				{:else}
					<dd class="min-w-0 break-words text-ink-700">{a.valor}</dd>
				{/if}
			</div>
		{/each}
	</dl>
{/if}
