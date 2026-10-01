<!--
TYPE: Functional
ROLE: Panel de la caja seleccionada (UI-06 CD): 360px con foto, bio y acciones.
RESPONSIBILITY: Mostrar el detalle y emitir seguir/mensaje/perfil; sin fetch.
-->
<script lang="ts">
	/**
	 * @component PanelCaja
	 * @description Panel de 360 px que entra desde la derecha: foto de 96 px,
	 * bio a 3 líneas, hasta 4 atributos como chips, Seguir/Mensaje, 3 papelitos
	 * recientes y Ver perfil completo. Privada: candado + Solicitar seguir.
	 */
	import BotonSeguir from '$lib/features/world/BotonSeguir.svelte';
	import Icono from '$lib/design-system/primitives/Icono.svelte';

	export interface Reciente {
		id: string;
		titulo: string;
	}
	interface Props {
		username: string;
		nombre: string | null;
		foto_url: string | null;
		bio: string | null;
		insignia: string | null;
		privada: boolean;
		atributos: Array<{ clave: string; valor: string }>;
		recientes: Reciente[];
		esPropia: boolean;
		visitante: boolean;
		oncerrar: () => void;
		onmensaje: () => void;
		onperfil: () => void;
		onposta: (id: string) => void;
		onsolicitar: () => void;
	}
	let { username, nombre, foto_url, bio, insignia, privada, atributos, recientes, esPropia, visitante, oncerrar, onmensaje, onperfil, onposta, onsolicitar }: Props = $props();
</script>

<aside aria-label="Detalle de la caja de {username}" class="pointer-events-auto z-mapa-overlay flex max-h-[70dvh] w-[22.5rem] max-w-[calc(100dvw-2rem)] flex-col overflow-y-auto rounded-xl border border-ink-300 bg-paper-raised shadow-xl">
	<div class="flex items-start justify-between gap-2 p-3 pb-0">
		<div class="flex min-w-0 items-center gap-3">
			{#if foto_url && !privada}
				<img src={foto_url} alt="Foto de {username}" class="h-24 w-24 rounded-xl object-cover" />
			{:else}
				<span aria-hidden="true" class="flex h-24 w-24 items-center justify-center rounded-xl bg-paper text-4xl">{#if privada}<Icono nombre="Lock" tamano={24} />{:else}<Icono nombre="User" tamano={24} />{/if}</span>
			{/if}
			<div class="min-w-0">
				<p class="truncate text-body font-bold">{nombre?.trim() ? nombre : username}</p>
				<p class="truncate text-caption text-ink-700">@{username}</p>
				{#if insignia}<p class="mt-0.5 inline-block rounded-full bg-ink-900 px-2 py-0.5 text-caption font-bold text-white">{insignia}</p>{/if}
			</div>
		</div>
		<button type="button" aria-label="Cerrar panel de la caja" class="cursor-pointer rounded px-2 py-1 font-bold" onclick={oncerrar}><Icono nombre="X" /></button>
	</div>
	{#if privada}
		<div class="flex flex-col items-center gap-2 p-4 text-center" role="status">
			<p class="text-body font-bold">Cuenta privada</p>
			<p class="text-caption text-ink-700">Solo muestra su nombre de usuario.</p>
			<button type="button" class="cursor-pointer rounded-md bg-brand px-3 py-1.5 text-body font-bold text-white" onclick={onsolicitar}>Solicitar seguir</button>
		</div>
	{:else}
		{#if bio}<p class="line-clamp-3 px-3 pt-2 text-body">{bio}</p>{/if}
		{#if atributos.length > 0}
			<ul class="flex flex-wrap gap-1.5 px-3 pt-2" aria-label="Atributos visibles">
				{#each atributos.slice(0, 4) as a (a.clave)}
					<li class="rounded-full bg-paper px-2 py-0.5 text-caption"><strong>{a.clave}:</strong> {a.valor}</li>
				{/each}
			</ul>
		{/if}
		{#if !esPropia}
			<div class="flex gap-2 px-3 pt-3">
				{#if visitante}
					<button type="button" class="cursor-pointer rounded-md bg-brand px-3 py-1.5 text-body font-bold text-white" onclick={onmensaje}>Seguir</button>
				{:else}
					<BotonSeguir username={username} />
				{/if}
				<button type="button" class="cursor-pointer rounded-md border border-ink-300 px-3 py-1.5 text-body" onclick={onmensaje}>Mensaje</button>
			</div>
		{/if}
		{#if recientes.length > 0}
			<div class="px-3 pt-3">
				<h3 class="text-caption font-bold text-ink-700">Postas recientes</h3>
				<ul class="mt-1 flex flex-col gap-1">
					{#each recientes.slice(0, 3) as r (r.id)}
						<li>
							<button type="button" class="w-full cursor-pointer truncate rounded-md bg-paper px-2 py-1.5 text-left text-body" onclick={() => onposta(r.id)}><Icono nombre="FileText" /> {r.titulo}</button>
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	{/if}
	<button type="button" class="m-3 mb-3 cursor-pointer rounded-md border border-ink-300 px-3 py-1.5 text-body font-bold" onclick={onperfil}>Ver perfil completo</button>
</aside>
