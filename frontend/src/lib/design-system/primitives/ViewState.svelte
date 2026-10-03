<!--
TYPE: Functional
ROLE: Estado uniforme de listas (carga, error, vacío)
RESPONSIBILITY: Resolver cargando/error/vacío/contenido para todas las listas
MAIN OPERATION: Renderiza un estado según props; el contenido va en snippet
-->
<script lang="ts">
	/**
	 * @component EstadoVista
	 * @description Un solo componente para los tres estados de cada lista:
	 *              skeleton con aria-busy, error con reintento y vacío con
	 *              acción. El contenido listo va en el snippet `children`.
	 */
	import type { Snippet } from 'svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Skeleton from '$lib/design-system/primitives/Skeleton.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import IlustracionVacio from '$lib/design-system/primitives/IlustracionVacio.svelte';
	import { ERRORES } from '$lib/voz/messages';

	type Props = {
		cargando: boolean;
		error: string | null;
		vacio: boolean;
		titleVacio: string;
		textVacio: string;
		etiquetaReintento?: string;
		etiquetaActionVacio?: string;
		ilustracion?: 'ciudad' | 'papelitos' | 'buzon' | 'campana' | 'marcador' | 'candado';
		/** Estado sin permiso: candado + "Esto es privado" + acción. */
		sinPermiso?: boolean;
		textSinPermiso?: string;
		etiquetaActionPermiso?: string;
		onactionPermiso?: () => void;
		/** request_id del error (se muestra en micro). */
		requestId?: string | null;
		onreintentar?: () => void;
		onactionVacio?: () => void;
		children: Snippet;
	};

	let {
		cargando,
		error,
		vacio,
		titleVacio,
		textVacio,
		etiquetaReintento = 'Reintentar',
		etiquetaActionVacio,
		ilustracion = 'papelitos',
		sinPermiso = false,
		textSinPermiso = 'Esto es privado',
		etiquetaActionPermiso,
		onactionPermiso,
		requestId = null,
		onreintentar,
		onactionVacio,
		children
	}: Props = $props();
</script>

{#if cargando}
	<div class="flex flex-col gap-3" aria-busy="true" aria-label="Cargando">
		<Skeleton variant="rect" height="96px" />
		<Skeleton variant="rect" height="96px" />
		<Skeleton variant="text" width="30%" />
	</div>
{:else if error}
	<div class="rounded-none border border-ink-300 bg-paper-raised py-10 text-center" role="alert">
		<Icon name="TriangleAlert" clase="mx-auto mb-2" />
		<p class="mb-1 text-body text-ink-900">{ERRORES.carga}</p>
		<p class="mb-3 text-caption text-ink-600">{error}</p>
		{#if onreintentar}
			<Button variant="secondary" onclick={onreintentar}>{etiquetaReintento}</Button>
		{/if}
		{#if requestId}
			<p class="mt-3 text-micro text-ink-600 tabular-nums">{requestId}</p>
		{/if}
	</div>
{:else if sinPermiso}
	<div class="rounded-none border border-ink-300 bg-paper-raised p-8 text-center">
		<IlustracionVacio name="candado" />
		<p class="mt-2 font-display text-lg font-bold text-ink-900">Esto es privado</p>
		<p class="mx-auto mt-1 max-w-sm text-body text-ink-600">{textSinPermiso}</p>
		{#if etiquetaActionPermiso && onactionPermiso}
			<div class="mt-4 flex justify-center">
				<Button variant="brand" onclick={onactionPermiso}>{etiquetaActionPermiso}</Button>
			</div>
		{/if}
	</div>
{:else if vacio}
	<div class="rounded-none border border-dashed border-ink-300 bg-paper-raised p-8 text-center">
		<IlustracionVacio name={ilustracion} />
		<p class="font-display text-lg font-bold text-ink-900">{titleVacio}</p>
		<p class="mx-auto mt-1 max-w-sm text-body text-ink-600">{textVacio}</p>
		{#if etiquetaActionVacio && onactionVacio}
			<div class="mt-4 flex justify-center">
				<Button variant="brand" onclick={onactionVacio}>{etiquetaActionVacio}</Button>
			</div>
		{/if}
	</div>
{:else}
	{@render children()}
{/if}
