<!--
TYPE: Functional
ROLE: Buscador del mapa (UI-06 AC): texto + chips + sugerencias en 3 bloques.
RESPONSIBILITY: Emitir la búsqueda y la selección; el fetch lo hace la página.
-->
<script lang="ts">
	/**
	 * @component BuscadorMapa
	 * @description Texto con sugerencias en tres bloques (Atributos, Personas y
	 * grupos, Postas) + chips Todo/Personas/Grupos/Postas + selects de
	 * Categoría/Zona/Atributo. Teclado: ↑↓ navega, Enter elige, Esc cierra.
	 */
	import type { Segmento, SugerenciaPersona, SugerenciaPosta } from './vista';
	import Icono from '$lib/design-system/primitives/Icono.svelte';

	interface Props {
		texto: string;
		segmento: Segmento;
		categoria: string;
		zona: string;
		attrClave: string;
		attrValor: string;
		categorias: Array<{ slug: string; nombre: string }>;
		zonas: Array<{ code: string; name: string }>;
		claves: Array<{ clave: string; terrenos: number }>;
		valores: Array<{ valor: string; terrenos: number }>;
		sugerPersonas: SugerenciaPersona[];
		sugerPostas: SugerenciaPosta[];
		ontexto: (v: string) => void;
		onsegmento: (v: Segmento) => void;
		oncategoria: (v: string) => void;
		onzona: (v: string) => void;
		onattr: (clave: string, valor: string) => void;
		onbuscar: () => void;
		onelegirPersona: (username: string) => void;
		onelegirPosta: (ocupante: string) => void;
		onelegirAtributo: (clave: string, valor: string) => void;
		onquitarFiltros: () => void;
	}
	let {
		texto, segmento, categoria, zona, attrClave, attrValor,
		categorias, zonas, claves, valores, sugerPersonas, sugerPostas,
		ontexto, onsegmento, oncategoria, onzona, onattr,
		onbuscar, onelegirPersona, onelegirPosta, onelegirAtributo, onquitarFiltros
	}: Props = $props();

	let abierto = $state(false);
	let activo = $state(0);

	type Item =
		| { kind: 'attr'; clave: string; valor: string; label: string }
		| { kind: 'persona'; username: string; label: string }
		| { kind: 'posta'; ocupante: string; label: string };
	let items = $derived<Item[]>([
		...valores.slice(0, 4).map((v) => ({ kind: 'attr' as const, clave: attrClave || v.valor, valor: v.valor, label: `${attrClave || 'atributo'} · ${v.valor}` })),
		...sugerPersonas.map((p) => ({ kind: 'persona' as const, username: p.username, label: p.username })),
		...sugerPostas.map((t) => ({ kind: 'posta' as const, ocupante: t.ocupante, label: t.titulo }))
	]);
	let hayFiltros = $derived(categoria !== '' || zona !== '' || attrClave !== '' || segmento !== 'todo');

	function alTecla(e: KeyboardEvent) {
		if (e.key === 'ArrowDown') {
			e.preventDefault();
			abierto = true;
			activo = items.length ? (activo + 1) % items.length : 0;
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			activo = items.length ? (activo - 1 + items.length) % items.length : 0;
		} else if (e.key === 'Enter') {
			e.preventDefault();
			const it = abierto ? items[activo] : undefined;
			if (!it) { abierto = false; onbuscar(); return; }
			abierto = false;
			if (it.kind === 'persona') onelegirPersona(it.username);
			else if (it.kind === 'posta') onelegirPosta(it.ocupante);
			else onelegirAtributo(it.clave, it.valor);
		} else if (e.key === 'Escape') {
			abierto = false;
		}
	}

	const segmentos: Array<{ id: Segmento; label: string }> = [
		{ id: 'todo', label: 'Todo' },
		{ id: 'personas', label: 'Personas' },
		{ id: 'grupos', label: 'Grupos' },
		{ id: 'postas', label: 'Postas' }
	];
</script>

<div class="flex w-full max-w-xl flex-col gap-1.5">
	<div class="relative">
		<input
			id="buscador-mapa"
			type="search"
			value={texto}
			placeholder="Buscar en la ciudad…"
			aria-label="Buscar en el mapa por texto"
			role="combobox"
			aria-expanded={abierto && items.length > 0}
			aria-controls="sugerencias-mapa"
			aria-activedescendant={abierto && items[activo] ? `sug-${activo}` : undefined}
			class="w-full rounded-lg border border-ink-300 bg-paper-raised px-3 py-2 text-body shadow-md"
			oninput={(e) => { ontexto((e.target as HTMLInputElement).value); abierto = true; activo = 0; }}
			onfocus={() => (abierto = true)}
			onkeydown={alTecla}
		/>
		{#if abierto && items.length > 0}
			<div id="sugerencias-mapa" role="listbox" aria-label="Sugerencias" class="absolute inset-x-0 top-full z-menu mt-1 max-h-72 overflow-y-auto rounded-lg border border-ink-300 bg-paper-raised p-1 shadow-xl">
				{#if valores.length > 0}
					<p class="px-2 pt-1 text-caption font-bold text-ink-700" aria-hidden="true">Atributos</p>
				{/if}
				{#if sugerPersonas.length > 0}
					<p class="px-2 pt-1 text-caption font-bold text-ink-700" aria-hidden="true">Personas y grupos</p>
				{/if}
				{#if sugerPostas.length > 0}
					<p class="px-2 pt-1 text-caption font-bold text-ink-700" aria-hidden="true">Postas</p>
				{/if}
				{#each items as it, i (i)}
					<button
						id={`sug-${i}`}
						type="button"
						role="option"
						aria-selected={i === activo}
						class="flex w-full cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-left text-body {i === activo ? 'bg-brand-soft' : ''}"
						onmouseenter={() => (activo = i)}
						onclick={() => {
							abierto = false;
							if (it.kind === 'persona') onelegirPersona(it.username);
							else if (it.kind === 'posta') onelegirPosta(it.ocupante);
							else onelegirAtributo(it.clave, it.valor);
						}}
					>
						{#if it.kind === 'persona'}<span aria-hidden="true"><Icono nombre="User" /></span>{/if}
						{#if it.kind === 'posta'}<span aria-hidden="true"><Icono nombre="FileText" /></span>{/if}
						{#if it.kind === 'attr'}<span aria-hidden="true"><Icono nombre="Tag" /></span>{/if}
						<span class="truncate">{it.label}</span>
					</button>
				{/each}
			</div>
		{/if}
	</div>
	<div class="flex flex-wrap items-center gap-1.5" aria-label="Filtros del mapa">
		<div role="group" aria-label="Segmento" class="flex gap-1 rounded-md border border-ink-300 bg-paper-raised p-0.5 shadow-md">
			{#each segmentos as s (s.id)}
				<button type="button" aria-pressed={segmento === s.id} class="cursor-pointer rounded px-2 py-1 text-caption font-bold {segmento === s.id ? 'bg-brand text-white' : 'text-ink-700'}" onclick={() => onsegmento(s.id)}>{s.label}</button>
			{/each}
		</div>
		<select aria-label="Filtrar por categoría" class="cursor-pointer rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-caption shadow-md" value={categoria} onchange={(e) => oncategoria((e.target as HTMLSelectElement).value)}>
			<option value="">Categoría</option>
			{#each categorias as c (c.slug)}<option value={c.slug}>{c.nombre}</option>{/each}
		</select>
		<select aria-label="Filtrar por zona" class="cursor-pointer rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-caption shadow-md" value={zona} onchange={(e) => onzona((e.target as HTMLSelectElement).value)}>
			<option value="">Zona</option>
			{#each zonas as z (z.code)}<option value={z.code}>{z.name}</option>{/each}
		</select>
		<select aria-label="Filtrar por atributo" class="cursor-pointer rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-caption shadow-md" value={attrClave} onchange={(e) => onattr((e.target as HTMLSelectElement).value, '')}>
			<option value="">Atributo</option>
			{#each claves as c (c.clave)}<option value={c.clave}>{c.clave} ({c.terrenos})</option>{/each}
		</select>
		{#if attrClave}
			<select aria-label="Valor del atributo" class="cursor-pointer rounded-md border border-ink-300 bg-paper-raised px-2 py-1 text-caption shadow-md" value={attrValor} onchange={(e) => onattr(attrClave, (e.target as HTMLSelectElement).value)}>
				<option value="">Valor</option>
				{#each valores as v (v.valor)}<option value={v.valor}>{v.valor} ({v.terrenos})</option>{/each}
			</select>
		{/if}
		{#if hayFiltros}
			<button type="button" class="cursor-pointer rounded-md px-2 py-1 text-caption font-bold text-brand" onclick={onquitarFiltros}>Quitar filtros</button>
		{/if}
	</div>
</div>
