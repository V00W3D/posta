// RESPONSIBILITY: sección "Quién la ve y dónde" del composer (PRIV-03):
//   botón cíclico de visibilidad, desplegable de canal, base personalizada,
//   excepto libre y picker de grupo. Presentacional: el estado vive en PostForm.
<script lang="ts">

import { VISIBILIDADES, labelVisibility, type VisibilidadPosta } from './visibility';
import Avatar from '$lib/design-system/primitives/Avatar.svelte';
import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';

type Props = {
	/** Nivel actual (el botón lo cicla el padre). */
	visibilidad: VisibilidadPosta;
	/** Base cuando el modo es personalizado. */
	base: VisibilidadPosta;
	/** Canal elegido. */
	canal: string;
	/** Usernames o slugs excluidos. */
	excluidos: string[];
	/** Grupo destinatario cuando visibilidad es grupo. */
	groupSlug: string;
	/** Seguidos (datalist del excepto). */
	amigos: Array<{ username: string }>;
	/** Mis grupos (datalist + picker). */
	grupos: Array<{ slug: string; nombre: string; foto: string | null }>;
	/** Cargando grupos. */
	cargandoGrupos: boolean;
	/** Callbacks al padre (dueño del estado). */
	onCycleVis: () => void;
	onCycleBase: () => void;
	onElegirCanal: (id: string) => void;
	onExcepto: (texto: string) => void;
	onFocoExcepto: () => void;
	onElegirGrupo: (slug: string) => void;
};

let {
	visibilidad,
	base,
	canal,
	excluidos,
	groupSlug,
	amigos,
	grupos,
	cargandoGrupos,
	onCycleVis,
	onCycleBase,
	onElegirCanal,
	onExcepto,
	onFocoExcepto,
	onElegirGrupo
}: Props = $props();

/** Desplegable de canales abierto o cerrado (estado local de UI). */
let abierto = $state(false);

/** Canales elegibles al publicar (sistema lo usa solo la red). */
const CANALES: { id: string; label: string; icon: IconName }[] = [
	{ id: 'global', label: 'Global', icon: 'Earth' },
	{ id: 'mercado', label: 'Mercado', icon: 'Banknote' },
	{ id: 'eventos', label: 'Eventos', icon: 'CalendarDays' },
	{ id: 'ayuda', label: 'Ayuda', icon: 'HandHeart' },
	{ id: 'alertas', label: 'Alertas', icon: 'Megaphone' }
];

const infoVis = (): { label: string; icon: IconName } => {
	const o = VISIBILIDADES.find((x) => x.value === visibilidad);
	return { label: o?.label ?? labelVisibility(visibilidad), icon: (o?.icon ?? 'Earth') as IconName };
};

const infoBase = (): { label: string; icon: IconName } => {
	const o = VISIBILIDADES.find((x) => x.value === base);
	return { label: o?.label ?? labelVisibility(base), icon: (o?.icon ?? 'Users') as IconName };
};

const infoCanal = () => CANALES.find((c) => c.id === canal) ?? CANALES[0];

const visInfo = $derived(infoVis());
const baseVisInfo = $derived(infoBase());
const chanInfo = $derived(infoCanal());

const tocarCanal = (id: string): void => {
	abierto = false;
	onElegirCanal(id);
};
</script>

<fieldset>
	<legend class="type-kicker mb-2">Quién la ve y dónde</legend>
	<div class="flex gap-2">
		<button
			type="button"
			title="Tocar para cambiar quién la ve"
			onclick={onCycleVis}
			aria-label="Quién la ve: {visInfo.label}. Tocar para cambiar"
			class="flex min-h-[44px] flex-1 items-center gap-2 border border-ink-900 bg-paper-raised px-3 transition-all active:scale-95"
		>
			<Icon name={visInfo.icon} tamano={20} decorativo />
			<span class="text-body font-bold text-ink-900">{visInfo.label}</span>
		</button>
		<div class="relative flex-1">
			<button
				type="button"
				onclick={() => (abierto = !abierto)}
				aria-expanded={abierto}
				aria-label="Canal: {chanInfo.label}. Tocar para cambiar"
				class="flex min-h-[44px] w-full items-center gap-2 border border-ink-300 bg-paper px-3 transition-all active:scale-95"
			>
				<Icon name={chanInfo.icon} tamano={20} decorativo />
				<span class="text-body font-bold text-ink-900">{chanInfo.label}</span>
				<span class="ml-auto"><Icon name={abierto ? 'ChevronUp' : 'ChevronDown'} tamano={20} decorativo /></span>
			</button>
			{#if abierto}
				<ul role="menu" aria-label="Canal" style="z-index: var(--z-menu)" class="absolute right-0 mt-1 w-full border border-ink-900 bg-paper shadow-lg">
					{#each CANALES as c (c.id)}
						<li>
							<button
								type="button"
								role="menuitemradio"
								aria-checked={canal === c.id}
								onclick={() => tocarCanal(c.id)}
								class="flex min-h-[44px] w-full items-center gap-2 px-3 text-left {canal === c.id ? 'bg-ink-100' : ''}"
							>
								<Icon name={c.icon} tamano={20} decorativo />
								<span class="text-body text-ink-900">{c.label}</span>
								{#if canal === c.id}
									<span class="ml-auto"><Icon name="Check" tamano={20} decorativo /></span>
								{/if}
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	</div>
	{#if visibilidad === 'personalizada'}
		<button
			type="button"
			title="Tocar para cambiar la visibilidad base"
			onclick={onCycleBase}
			aria-label="La ven: {baseVisInfo.label}. Tocar para cambiar"
			class="mt-2 flex min-h-[44px] w-full items-center gap-2 border border-ink-300 bg-paper px-3 transition-all active:scale-95"
		>
			<Icon name={baseVisInfo.icon} tamano={20} decorativo />
			<span class="text-body text-ink-900">La ven: <strong>{baseVisInfo.label}</strong></span>
		</button>
	{/if}
	<div class="mt-2">
		<label for="posta-excepto" class="text-body text-ink-600">Excepto:</label>
		<input
			id="posta-excepto"
			type="text"
			value={excluidos.join(', ')}
			oninput={(e) => onExcepto(e.currentTarget.value)}
			onfocus={onFocoExcepto}
			placeholder="usuarios o grupos, separados por coma"
			list="posta-excepto-sugeridos"
			autocomplete="off"
			class="mt-1 min-h-[44px] w-full border border-ink-300 bg-paper px-3 text-body text-ink-900 placeholder:text-ink-500 focus:border-brand focus:outline-none"
		/>
		<datalist id="posta-excepto-sugeridos">
			{#each amigos as a (a.username)}<option value={a.username}></option>{/each}
			{#each grupos as g (g.slug)}<option value={g.slug}></option>{/each}
		</datalist>
		{#if excluidos.length > 0}
			<p class="mt-1 text-body font-semibold text-ink-900">{excluidos.length} no la {excluidos.length === 1 ? 've' : 'ven'}</p>
		{/if}
	</div>
	{#if visibilidad === 'grupo'}
		<div class="mt-2 border border-ink-300" role="radiogroup" aria-label="A qué grupo">
			{#if cargandoGrupos}
				<p class="px-3 py-2 text-body text-ink-600">Buscando tus groups…</p>
			{:else if grupos.length === 0}
				<p class="px-3 py-2 text-body text-ink-600">No estás en ningún grupo todavía.</p>
			{:else}
				<ul class="divide-y divide-ink-200">
					{#each grupos as g (g.slug)}
						<li>
							<button
								type="button"
								role="radio"
								aria-checked={groupSlug === g.slug}
								onclick={() => onElegirGrupo(g.slug)}
								class="flex w-full items-center gap-3 px-3 py-2 text-left {groupSlug === g.slug ? 'bg-ink-100' : ''}"
							>
								<Avatar username={g.nombre} fotoUrl={g.foto} tamano={40} insignia="grupo" />
								<span class="text-body font-semibold text-ink-900">{g.nombre}</span>
								{#if groupSlug === g.slug}
									<span class="ml-auto"><Icon name="Check" tamano={20} decorativo /></span>
								{/if}
							</button>
						</li>
					{/each}
				</ul>
			{/if}
		</div>
	{/if}
	{#if canal === 'mercado'}
		<p class="mt-2 text-body text-ink-600">El mercado pide foto, precio y operación: se valida al publicar.</p>
	{:else if canal === 'eventos'}
		<p class="mt-2 text-body text-ink-600">El evento pide fecha y lugar: se valida al publicar.</p>
	{:else if canal === 'alertas'}
		<p class="mt-2 text-body text-ink-600">Si sabés la zona, sumala abajo: ayuda a ubicar el aviso.</p>
	{/if}
</fieldset>
