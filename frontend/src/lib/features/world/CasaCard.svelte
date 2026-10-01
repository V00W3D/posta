<script lang="ts">
/**
 * @component CasaCard
 * @description Card de la caja: foto, bio, atributos visibles, postas
 *              recientes e insignias empresa/grupo; de ahí se visita el
 *              perfil (/user/:username) o el grupo (/grupo/:slug).
 *
 * @prop {Parcela} parcela - Perfil seleccionado (user, foto, bio, postas).
 * @prop {Array<{clave:string;valor:string}>} atributos - Datos visibles.
 * @prop {() => void} oncerrar - Cierra con X/Escape/click afuera.
 */
import { onMount } from 'svelte';
import { goto } from '$app/navigation';
import EmpresaTienda from '$lib/features/world/EmpresaTienda.svelte';
import BotonSeguir from '$lib/features/world/BotonSeguir.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';
import type { Parcela } from '$lib/features/world/api';
import { urlSegura } from '$lib/utils/format';

interface Props {
	parcela: Parcela;
	atributos?: Array<{ clave: string; valor: string }>;
	vecinas?: Parcela[];
	oncerrar?: () => void;
	onsaltar?: (username: string) => void;
}

let { parcela, atributos = [], vecinas = [], oncerrar, onsaltar }: Props = $props();

let titulo = $derived(parcela.tipo === 'grupo' ? (parcela.nombre?.trim() ? parcela.nombre : parcela.username) : parcela.username);
let inicial = $derived(titulo.trim().charAt(0).toUpperCase() || 'V');
let foto = $derived(urlSegura(parcela.foto_url ?? null));
let esEmpresa = $derived(parcela.tipo_cuenta === 'empresa');
let esGrupo = $derived(parcela.tipo === 'grupo');
let destino = $derived(esGrupo ? `/grupo/${parcela.slug ?? parcela.username}` : `/user/${parcela.username}`);
// La ficha EmpresaTienda ya muestra rubro/dirección/horario/contacto.
const RESERVADAS = ['rubro', 'direccion', 'dirección', 'horario', 'contacto'];
let chips = $derived(esEmpresa && !esGrupo ? atributos.filter((a) => !RESERVADAS.includes(a.clave)) : atributos);
let btnCerrar: HTMLButtonElement | undefined = $state();

// Propósito: al abrir, el foco cae en el botón cerrar para teclado.
// Si falla, el foco queda donde estaba pero la card sigue operable.
onMount(() => btnCerrar?.focus());
</script>

<div
	class="casa-card pointer-events-auto absolute top-3 left-3 z-mapa-overlay w-64 rounded-xl border border-ink-300 bg-paper-raised p-3 shadow-lg max-sm:top-auto max-sm:right-3 max-sm:bottom-3 max-sm:left-3 max-sm:w-auto"
	role="dialog"
	aria-modal="false"
	aria-label={`Caja de ${titulo}${esEmpresa ? ', empresa' : ''}${esGrupo ? ', grupo' : ''}, caja seleccionada`}
>
	<div class="flex items-start justify-between gap-2">
		<div class="flex items-center gap-2">
			{#if foto}
				<img
					src={foto}
					alt={`Foto de ${titulo}`}
					class="dis07-foto-mapa h-10 w-10 shrink-0 rounded-full border border-ink-300 object-cover"
					loading="lazy"
				/>
			{:else}
				<span
					class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand font-display text-lg font-black text-white"
					aria-hidden="true"
				>
					{inicial}
				</span>
			{/if}
			<div class="min-w-0">
				<p class="truncate text-body font-bold text-ink-900">
					{titulo}
					{#if esEmpresa}
						<span class="ml-1 rounded-full bg-brand px-1.5 py-0.5 text-caption font-bold text-white" title="Cuenta de empresa">Empresa</span>
					{/if}
					{#if esGrupo}
						<span class="ml-1 rounded-full bg-ink-900 px-1.5 py-0.5 text-caption font-bold text-white" title="Grupo">Grupo</span>
					{/if}
				</p>
			</div>
		</div>
		<button
			bind:this={btnCerrar}
			type="button"
			class="cursor-pointer rounded px-2 py-1 text-body font-bold text-ink-700 hover:text-brand"
			aria-label="Cerrar tarjeta"
			onclick={() => oncerrar?.()}
		>
			<Icono nombre="X" />
		</button>
	</div>
	{#if parcela.bio}
		<p class="mt-2 line-clamp-3 text-body text-ink-900">{parcela.bio}</p>
	{/if}
	{#if esEmpresa && !esGrupo}
		<EmpresaTienda {atributos} />
	{/if}
	{#if chips.length > 0}
		<ul class="mt-2 flex flex-wrap gap-1" aria-label="Datos visibles">
			{#each chips as a (a.clave)}
				<li class="rounded-full border border-ink-300 bg-paper px-2 py-0.5 text-caption text-ink-700">
					{a.clave}: {a.valor}
				</li>
			{/each}
		</ul>
	{/if}
	<p class="mt-2 text-caption text-ink-700">
		{parcela.n_postas === 1 ? '1 posta publicada' : `${parcela.n_postas} postas publicadas`}
	</p>
	<div class="mt-2 flex gap-2">
		<button
			type="button"
			class="flex-1 cursor-pointer rounded-md bg-brand px-3 py-2 text-body font-bold text-white hover:brightness-110"
			onclick={() => goto(destino)}
		>
			{esGrupo ? 'Visitar grupo' : 'Visitar perfil'}
		</button>
	</div>
	{#if !esGrupo}
		<div class="mt-2">
			<BotonSeguir username={parcela.username} />
		</div>
	{/if}
	{#if vecinas.length > 0}
		<div class="mt-2 border-t border-ink-300 pt-2">
			<p class="text-caption font-bold text-ink-700">Vecinas ({vecinas.length})</p>
			<ul class="mt-1 grid grid-cols-4 gap-1" aria-label="Cajas vecinas">
				{#each vecinas.slice(0, 8) as v (v.username)}
					<li>
						<button
							type="button"
							class="w-full cursor-pointer truncate rounded-md border border-ink-300 bg-paper px-1 py-1 text-caption font-bold text-ink-900 hover:border-brand"
							title={`Saltar a ${v.username}`}
							onclick={() => onsaltar?.(v.username)}
						>
							{v.username}
						</button>
					</li>
				{/each}
			</ul>
		</div>
	{/if}
</div>

<style>
	@media (prefers-reduced-motion: reduce) {
		.casa-card {
			transition: none !important;
		}
	}
</style>
