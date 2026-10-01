<!--
TYPE: Functional
ROLE: Secciones 02-04 del alta de postas (ubicación, resolución, estilo)
RESPONSIBILITY: Ubicación colapsable + regla + estilo del papelito
MAIN OPERATION: Edita ubicación/regla/estilo vía binds con preview
-->
<script lang="ts">
	/**
	 * @component PostaFormEstilo
	 * @description Secciones 02 (Ubicación colapsable), 03 (Resolución) y 04
	 *              (Estilo del papelito con preview). Estado en `PostaForm`.
	 */
	import {
		BORDES,
		TEXTURAS,
		FUENTES_ESTILO,
		TINTAS,
		type PostaBorde,
		type PostaTextura,
		type PostaFuente,
		type PostaTinta,
		type ReglaResolucion
	} from '$lib/domain/posta';
	import { opcionesVisibilidad, conCandado, type VisibilidadPosta } from '$lib/features/postas/visibilidad';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import LocationPicker from '$lib/features/postas/LocationPicker.svelte';
	import PostaPapelPreview from '$lib/features/postas/PostaPapelPreview.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';

	interface Props {
		lat: number | null;
		lng: number | null;
		zonaEstado: 'idle' | 'loading' | 'inside' | 'outside' | 'error';
		regla: ReglaResolucion;
		borde: PostaBorde;
		textura: PostaTextura;
		fuente: PostaFuente;
		tinta: PostaTinta;
		intensidad: 1 | 2 | 3;
		titulo: string;
		opcionesRegla: Array<{ value: string; label: string }>;
		visibilidad: VisibilidadPosta;
		tengoGrupo: boolean;
	}

	let {
		lat = $bindable(null),
		lng = $bindable(null),
		zonaEstado = $bindable('idle'),
		regla = $bindable('in situ' as ReglaResolucion),
		borde = $bindable(),
		textura = $bindable(),
		fuente = $bindable(),
		tinta = $bindable(),
		intensidad = $bindable(2 as 1 | 2 | 3),
		titulo,
		opcionesRegla,
		visibilidad = $bindable('publica' as VisibilidadPosta),
		tengoGrupo = false
	}: Props = $props();
	let mostrarUbicacion = $state(false);
</script>

<!-- Sección: Ubicación (colapsable) -->
<div class="mt-6 border-t border-ink-200 pt-4" id="paso-3">
	<button
		type="button"
		class="type-kicker flex w-full cursor-pointer items-center gap-1.5 text-ink-900 transition-colors hover:text-brand"
		onclick={() => (mostrarUbicacion = !mostrarUbicacion)}
		aria-expanded={mostrarUbicacion}
	>
		{#if mostrarUbicacion}
			<Icono nombre="ChevronDown" />
		{:else}
			<Icono nombre="ChevronRight" />
		{/if}
		02 — Ubicación (opcional)
	</button>

	{#if mostrarUbicacion}
		<div class="mt-3 border-l-2 border-ink-200 pl-4">
			<LocationPicker bind:lat bind:lng bind:estado={zonaEstado} />
		</div>
	{/if}
</div>

<!-- Sección: Resolución -->
<div class="mt-6 border-t border-ink-200 pt-4">
	<p class="type-kicker mb-3">03 — Resolución</p>
	<Select label="Cómo se resuelve" bind:value={regla} options={opcionesRegla} />
</div>

<!-- Sección: Estilo del papelito -->
<div class="mt-6 border-t border-ink-200 pt-4" id="paso-4">
	<p class="type-kicker mb-3">04 — Estilo y visibilidad</p>
	<Select
		label="Quién puede verla"
		bind:value={visibilidad}
		options={opcionesVisibilidad(tengoGrupo).map((o) => ({ value: o.value, label: o.label }))}
	/>
	{#if conCandado(visibilidad)}
		<p class="mt-1 flex items-center gap-1 text-caption text-ink-600">
			<Icono nombre="Lock" /> Solo la ve quien corresponde
		</p>
	{/if}
	<div class="grid grid-cols-2 gap-3">
		<Select
			label="Borde"
			bind:value={borde}
			options={BORDES.map((b) => ({ value: b.value, label: b.label }))}
		/>
		<Select
			label="Textura"
			bind:value={textura}
			options={TEXTURAS.map((t) => ({ value: t.value, label: t.label }))}
		/>
	</div>
	<div class="mt-3 grid grid-cols-2 gap-3">
		<Select
			label="Letra"
			bind:value={fuente}
			options={FUENTES_ESTILO.map((f) => ({ value: f.value, label: f.label }))}
		/>
		<Select
			label="Tinta"
			bind:value={tinta}
			options={TINTAS.map((t) => ({ value: t.value, label: t.label }))}
		/>
	</div>
	<div class="mt-3">
		<label class="block">
			<span class="type-kicker">Intensidad — {intensidad}</span>
			<input
				type="range"
				min="1"
				max="3"
				step="1"
				bind:value={intensidad}
				class="mt-2 w-full cursor-pointer"
				aria-label="Intensidad del borde"
			/>
		</label>
	</div>
	<PostaPapelPreview {borde} {intensidad} {textura} {fuente} {tinta} {titulo} />
</div>
