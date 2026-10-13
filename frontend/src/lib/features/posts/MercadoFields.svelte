<script lang="ts">
	/**
	 * @component MercadoFields
	 * @description Secciones 4 y 4b del composer: precio+operación del
	 *              mercado y lugar+fecha de mercado/eventos/alertas.
	 *
	 * @prop {string} canal - Canal actual (decide qué se muestra).
	 * @prop {string} operation - Operación elegida (bindable).
	 * @prop {string} precio - Precio en texto (bindable).
	 * @prop {string} currency - Moneda (bindable).
	 * @prop {boolean} flexPrecio - Precio charlable (bindable).
	 * @prop {boolean} showPrice - Muestra el bloque de precio (bindable).
	 * @prop {string} country - País (bindable).
	 * @prop {string} region - Provincia (bindable).
	 * @prop {string} dateText - Fecha (bindable).
	 * @prop {string} lugar - Lugar libre (bindable).
	 */

	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import { CURRENCIES } from '$lib/contracts/currencies';
	import { esVenta } from '$lib/domain/post';
	import { PAISES, PROVINCIAS_AR } from '$lib/places/zonas';

	type Props = {
		/** Canal actual (decide qué se muestra). */
		canal: string;
		/** Operación elegida. */
		operation?: string;
		/** Precio en texto. */
		precio?: string;
		/** Moneda. */
		currency?: string;
		/** Precio charlable. */
		flexPrecio?: boolean;
		/** Muestra el bloque de precio. */
		showPrice?: boolean;
		/** País. */
		country?: string;
		/** Provincia. */
		region?: string;
		/** Fecha. */
		dateText?: string;
		/** Lugar libre. */
		lugar?: string;
	};

	let {
		canal,
		operation = $bindable(''),
		precio = $bindable(''),
		currency = $bindable(''),
		flexPrecio = $bindable(false),
		showPrice = $bindable(false),
		country = $bindable(''),
		region = $bindable(''),
		dateText = $bindable(''),
		lugar = $bindable('')
	}: Props = $props();

	/** Operaciones válidas del mercado (espejo del 400 del backend). */
	const OPERATIONS = [
		{ id: 'compra', label: 'Compra' },
		{ id: 'venta', label: 'Venta' },
		{ id: 'permuta', label: 'Permuta' },
		{ id: 'servicio', label: 'Servicio' },
		{ id: 'trabajo', label: 'Trabajo' }
	];
</script>

<!-- 4 · Precio y operación: siempre visible en el mercado -->
{#if esVenta(canal) && showPrice}
	<div class="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Operación">
		{#each OPERATIONS as o (o.id)}
			<button
				type="button"
				role="radio"
				aria-checked={operation === o.id}
				onclick={() => (operation = o.id)}
				class="min-h-[44px] px-4 text-body transition-all active:scale-95 {operation === o.id
					? 'bg-ink-900 font-bold text-paper'
					: 'border border-ink-300 bg-paper text-ink-600'}"
			>
				{o.label}
			</button>
		{/each}
	</div>
	<div class="grid grid-cols-2 gap-2">
		<Input
			label="Precio"
			bind:value={precio}
			inputmode="decimal"
			placeholder="Ej.: 15000"
		/>
		<Select
			label="Moneda"
			bind:value={currency}
			onchange={(e) => {
				currency = (e.currentTarget as HTMLSelectElement | null)?.value ?? '';
			}}
			options={CURRENCIES.map((m) => ({ value: m, label: m }))}
			placeholder="Elegí"
		/>
	</div>
	<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-900">
		<input type="checkbox" bind:checked={flexPrecio} class="h-5 w-5 accent-ink-900" />
		Precio charlable
	</label>
{/if}

<!-- 4b · Dónde y cuándo: mercado = país+provincia a elección (solo
     para filtrar por zona, nunca ubicación real); eventos y alertas =
     lugar y fecha libres. Sin GPS ni IP. -->
{#if esVenta(canal) || canal === 'eventos' || canal === 'alertas'}
	<div class="grid grid-cols-2 gap-2">
		{#if esVenta(canal)}
			<div>
				<Input
					label="País"
					bind:value={country}
					placeholder="Ej.: Argentina"
					list="paises-zona"
					autocomplete="off"
				/>
			</div>
			<div>
				<Input
					label="Provincia"
					bind:value={region}
					placeholder="Ej.: Tucumán"
					list="provincias-zona"
					autocomplete="off"
				/>
			</div>
		{/if}
		{#if canal === 'eventos' || canal === 'alertas'}
			<div>
				<Input label="Fecha" type="date" bind:value={dateText} />
			</div>
		{/if}
		{#if canal === 'eventos' || canal === 'alertas'}
			<div>
				<Input
					label="Lugar"
					bind:value={lugar}
					placeholder="Ej.: Plaza Independencia"
					autocomplete="off"
				/>
			</div>
		{/if}
	</div>
	<datalist id="paises-zona">
		{#each PAISES as p (p.nombre)}
			<option value={p.nombre}></option>
		{/each}
	</datalist>
	<datalist id="provincias-zona">
		{#each PROVINCIAS_AR as p (p)}
			<option value={p}></option>
		{/each}
	</datalist>
{/if}
