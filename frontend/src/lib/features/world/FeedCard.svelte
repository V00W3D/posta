<script lang="ts">
	/**
	 * @component FeedCard
	 * @description Card del feed con identidad por categoría: franja de
	 *              acento, verbos propios y adhesiones como toggle.
	 *
	 * @prop {Posta} posta - Posta del feed (GET /feed o /cuenta/guardados).
	 * @prop {() => void} onresolver - Callback tras resolver con éxito.
	 * @prop {() => void} onadherir - Callback tras cambiar una adhesión.
	 */
	import { goto } from '$app/navigation';
	import { postasApi, adhesionesApi } from '$lib/features/postas/api';
	import { verboResolver, porVencer } from '$lib/domain/posta';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { haceRelativo } from '$lib/utils/format';
	import {
		Tag,
		Search,
		TriangleAlert,
		HandHeart,
		Lightbulb,
		Wrench,
		MapPin,
		Flag
	} from '@lucide/svelte';
	import type { Posta } from '$lib/domain/posta';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import EmpresaBadge from '$lib/features/world/EmpresaBadge.svelte';

	// Propósito: el backend manda el nombre del icono de la categoría;
	// acá se mapea al componente Lucide real (desconocido → sin icono).
	const ICONOS: Record<string, typeof Tag> = {
		tag: Tag,
		search: Search,
		'triangle-alert': TriangleAlert,
		'hand-heart': HandHeart,
		lightbulb: Lightbulb,
		wrench: Wrench,
		'map-pin': MapPin
	};

	interface Props {
		posta: Posta;
		onresolver?: () => void;
		onadherir?: () => void;
		onguardar?: () => void;
	}

	let { posta, onresolver, onadherir }: Props = $props();

	let conteos = $state<Record<string, number>>({});
	let mias = $state<string[]>([]);
	let actuando = $state<string | null>(null);
	let modalReporte = $state(false);
	let motivo = $state('');
	let errorReporte = $state('');
	let enviandoReporte = $state(false);
	let cambiandoDisponible = $state(false);

	$effect(() => {
		conteos = { ...posta.adhesiones };
		mias = [...(posta.mis_adhesiones ?? [])];
	});

	const tiene = (t: string) => mias.includes(t);
	const n = (t: string) => conteos[t] ?? 0;
	let esMia = $derived(session.esAutor(posta.author_id));
	let inicial = $derived((posta.author_username ?? '?').slice(0, 1).toUpperCase());
	let acento = $derived(posta.categoria_accent ?? 'var(--color-brand)');
	let metrica = $derived(metricaDe(posta.categoria, posta, conteos));
	// Propósito: el lugar exacto de un evento solo lo ven el autor y
	// quienes marcaron Voy; al resto se les pide marcar Voy primero.
	let puedeVerLugar = $derived(
		posta.categoria !== 'lugares' || esMia || mias.includes('voy')
	);

	let esVenta = $derived(posta.categoria === 'venta_oferta');
	let esFlex = $derived(esVenta && posta.flex_price === true);
	let noDisponible = $derived(esVenta && posta.disponible === false);

	function metricaDe(cat: string, p: Posta, c: Record<string, number>): string {
		const vistas = `${p.vistas ?? 0} vistas`;
		const g = (t: string) => c[t] ?? 0;
		switch (cat) {
			case 'venta_oferta':
				return `${p.n_mensajes ?? 0} preguntas · ${g('interesa')} interesados · ${vistas}`;
			case 'objetos_perdidos':
				return `${g('lo_vi')} vistos · ${g('lo_tengo')} lo tienen · ${vistas}`;
			case 'alerta_reporte':
				return `${g('confirmo')} confirman · ${vistas}`;
			case 'ayuda_mutua':
				return `${g('puedo_ayudar')} ayudan · ${g('difundir')} difunden · ${vistas}`;
			case 'propuesta':
				return `${g('me_sumo')} sumados · ${vistas}`;
			case 'servicio':
				return `${g('pedir_turno')} turnos · ${g('recomendar')} recomiendan · ${vistas}`;
			case 'lugares':
				return `${g('voy')} van · ${vistas}`;
			default:
				return vistas;
		}
	}

	// Propósito: toggle de adhesión con sesión; sin sesión va a /login.
	// Efecto: actualiza el conteo local y avisa al padre.
	async function toggle(tipo: string, montoVal?: string) {
		if (!session.autenticado) {
			await goto('/login');
			return;
		}
		actuando = tipo;
		try {
			if (tiene(tipo)) {
				await adhesionesApi.sacar(posta.id, tipo);
				mias = mias.filter((x) => x !== tipo);
				conteos = { ...conteos, [tipo]: Math.max(0, n(tipo) - 1) };
			} else {
				await adhesionesApi.adherir(posta.id, tipo, montoVal);
				mias = [...mias, tipo];
				conteos = { ...conteos, [tipo]: n(tipo) + 1 };
			}
			onadherir?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo registrar');
		} finally {
			actuando = null;
		}
	}

	function irChat() {
		void goto(`/postas/${posta.id}`);
	}

	// Propósito: el autor marca Disponible/No disponible (PATCH editar).
	// Efecto: actualiza la posta local y avisa al padre para recargar.
	async function cambiarDisponible(valor: boolean) {
		cambiandoDisponible = true;
		try {
			const actualizada = await postasApi.editar(posta.id, { disponible: valor });
			posta.disponible = actualizada.disponible;
			toast.show('success', valor ? 'Marcada disponible' : 'Marcada no disponible');
			onadherir?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo cambiar');
		} finally {
			cambiandoDisponible = false;
		}
	}

	// Propósito: resolver es idempotente; ante éxito avisa al padre.
	async function resolver() {
		try {
			await postasApi.resolver(posta.id);
			toast.show('success', 'Posta resuelta');
			onresolver?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : 'No se pudo resolver');
		}
	}

	// Propósito: abre el modal de reporte; sin sesión manda a /login.
	// Efecto: resetea motivo y error antes de mostrar.
	function abrirReporte() {
		if (!session.autenticado) {
			void goto('/login');
			return;
		}
		motivo = '';
		errorReporte = '';
		modalReporte = true;
	}

	// Propósito: valida motivo 1–200 y lo manda al backend con sesión.
	// Si falla, muestra el error en el modal y con toast.
	async function enviarReporte() {
		const m = motivo.trim();
		if (m.length < 1 || m.length > 200) {
			errorReporte = 'Contanos el motivo en hasta 200 caracteres.';
			return;
		}
		enviandoReporte = true;
		errorReporte = '';
		try {
			await postasApi.reportar(posta.id, m);
			modalReporte = false;
			toast.show('success', 'Reporte enviado. Gracias por avisar.');
		} catch (e) {
			errorReporte = e instanceof Error ? e.message : 'No se pudo enviar el reporte.';
			toast.show('error', errorReporte);
		} finally {
			enviandoReporte = false;
		}
	}
</script>

<article
	aria-label={`Posta de ${posta.author_username}: ${posta.titulo}`}
	class="border border-ink-300 bg-paper-raised {posta.resolved ? 'opacity-60' : ''}"
	style:border-top={`6px solid ${acento}`}
>
	<div class="p-4">
		<header class="flex items-center gap-2">
			{#if posta.categoria_icon && ICONOS[posta.categoria_icon]}
				{@const IconoCat = ICONOS[posta.categoria_icon]}
				<span aria-hidden="true" title={posta.categoria} class="shrink-0 text-ink-700"><IconoCat size={20} /></span>
			{/if}
			<span
				aria-hidden="true"
				class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-display text-lg font-black text-white"
				style:background={acento}
			>
				{inicial}
			</span>
			<p class="min-w-0 flex-1 truncate font-display text-body font-bold text-ink-900">
				<span class="inline-flex items-center gap-1">
					{#if posta.grupo_nombre}
						{posta.grupo_nombre}
						<span class="font-normal text-ink-600">por {posta.author_username}</span>
					{:else}
						{posta.author_username}
					{/if}
					<EmpresaBadge tipo={posta.tipo_cuenta} />
				</span>
				<span class="font-normal text-ink-600"> · {haceRelativo(posta.created_at)}</span>
				{#if posta.resolved}<span class="font-normal text-ink-600"> · {verboResolver(posta.categoria)}</span
					>{/if}
				{#if posta.editada}<span class="font-normal text-ink-600"> · editada</span>{/if}
			{#if porVencer(posta)}<span class="font-normal text-ink-600"> · por vencer</span>{/if}
			</p>
			{#if !esMia}
				<button
					type="button"
					class="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center px-2 text-ink-600 hover:text-brand"
					title="Reportar"
					aria-label={`Reportar la posta «${posta.titulo}»`}
					onclick={abrirReporte}
				>
					<Flag size={16} aria-hidden="true" />
				</button>
			{/if}
		</header>

		<h2 class="mt-3 font-display text-display font-bold text-ink-900">{posta.titulo}</h2>
		{#if posta.author_vive_en?.trim()}
			<p class="mt-1 text-caption text-ink-600">Vive en {posta.author_vive_en}</p>
		{/if}
		{#if posta.cuerpo?.trim()}
			<p class="mt-1 line-clamp-4 max-w-prose text-body leading-relaxed text-ink-700">
				{posta.cuerpo}
			</p>
		{/if}

		{#if posta.categoria === 'venta_oferta'}
			{#if posta.foto}
				<img
					src={posta.foto}
					alt={`Foto de ${posta.titulo}`}
					loading="lazy"
					class="mt-3 aspect-video max-h-64 w-full border border-ink-200 object-cover"
				/>
			{/if}
			{#if posta.precio}
				<p class="mt-2 font-display text-display font-black text-ink-900">{posta.precio}</p>
			{/if}
			<div class="mt-1 flex flex-wrap items-center gap-2">
				{#if esFlex}
					<span class="bg-ink-900 px-2 py-1 text-caption font-bold text-white">Precio charlable</span>
				{/if}
				{#if noDisponible}
					<span class="border border-ink-300 px-2 py-1 text-caption font-bold text-ink-600">No disponible</span>
				{/if}
				{#if esMia && !posta.resolved}
					<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-2 text-body font-semibold text-ink-700">
						<input
							type="checkbox"
							checked={posta.disponible !== false}
							disabled={cambiandoDisponible}
							onchange={(e) => void cambiarDisponible((e.currentTarget as HTMLInputElement).checked)}
							aria-label="Disponible para la venta"
							class="h-5 w-5 accent-ink-900"
						/>
						Disponible
					</label>
				{/if}
			</div>
		{:else if posta.categoria === 'lugares'}
			{#if posta.foto}
				<img
					src={posta.foto}
					alt={`Foto de ${posta.titulo}`}
					loading="lazy"
					class="mt-3 aspect-video max-h-96 w-full border border-ink-200 object-cover"
				/>
			{/if}
			{#if posta.lugar}
				{#if puedeVerLugar}
					<p class="mt-2 text-body font-bold text-ink-900">Lugar: {posta.lugar}</p>
				{:else}
					<p class="mt-2 text-body text-ink-600">Lugar privado · marcá Voy para verlo</p>
				{/if}
			{/if}
		{:else if posta.categoria === 'objetos_perdidos' && posta.lugar}
			<p class="mt-2 text-body font-bold text-ink-900">Perdido en: {posta.lugar}</p>
		{/if}

		{#if posta.categoria === 'alerta_reporte' && n('confirmo') >= 15}
			<p class="mt-2 inline-block bg-ink-900 px-2 py-1 text-caption font-bold text-white">
				Verificada por vecinos
			</p>
		{/if}
		{#if posta.categoria === 'propuesta' && n('me_sumo') >= 10}
			<p class="mt-2 inline-block bg-ink-900 px-2 py-1 text-caption font-bold text-white">
				Con apoyo
			</p>
		{/if}

		<p class="mt-2 text-caption text-ink-600" aria-label="Contadores">{metrica}</p>

		{#if (posta.ultimos_mensajes?.length ?? 0) > 0 && ['venta_oferta', 'propuesta', 'servicio', 'lugares'].includes(posta.categoria)}
			<ul class="mt-2 flex flex-col gap-1 border-t border-ink-200 pt-2" aria-label="Últimos mensajes">
				{#each posta.ultimos_mensajes!.slice(0, 2) as m}
					<li class="truncate text-body text-ink-700">
						<span class="font-bold text-ink-900">{m.author_username}:</span>
						{m.cuerpo}
					</li>
				{/each}
			</ul>
		{/if}

		<div class="mt-1 flex flex-wrap items-center gap-2 border-t border-ink-200 pt-1">
			{#if posta.categoria === 'venta_oferta'}
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" onclick={irChat}>Preguntar</button>
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" aria-pressed={tiene('interesa') ? 'true' : 'false'} disabled={actuando === 'interesa'} onclick={() => toggle('interesa')}>
					{tiene('interesa') ? `Interesado (${n('interesa')})` : 'Me interesa'}
				</button>
			{:else if posta.categoria === 'objetos_perdidos'}
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" aria-pressed={tiene('lo_vi') ? 'true' : 'false'} disabled={actuando === 'lo_vi'} onclick={() => toggle('lo_vi')}>
					{tiene('lo_vi') ? `Visto (${n('lo_vi')})` : 'Lo vi'}
				</button>
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" aria-pressed={tiene('lo_tengo') ? 'true' : 'false'} disabled={actuando === 'lo_tengo'} onclick={() => toggle('lo_tengo')}>
					{tiene('lo_tengo') ? `Lo tengo (${n('lo_tengo')})` : 'Lo tengo'}
				</button>
			{:else if posta.categoria === 'alerta_reporte'}
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" aria-pressed={tiene('confirmo') ? 'true' : 'false'} disabled={actuando === 'confirmo'} onclick={() => toggle('confirmo')}>
					{tiene('confirmo') ? `Confirmado (${n('confirmo')})` : 'Confirmar'}
				</button>
			{:else if posta.categoria === 'ayuda_mutua'}
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" aria-pressed={tiene('puedo_ayudar') ? 'true' : 'false'} disabled={actuando === 'puedo_ayudar'} onclick={() => toggle('puedo_ayudar')}>
					{tiene('puedo_ayudar') ? `Ayudo (${n('puedo_ayudar')})` : 'Puedo ayudar'}
				</button>
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" aria-pressed={tiene('difundir') ? 'true' : 'false'} disabled={actuando === 'difundir'} onclick={() => toggle('difundir')}>
					{tiene('difundir') ? `Difundido (${n('difundir')})` : 'Difundir'}
				</button>
			{:else if posta.categoria === 'propuesta'}
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" aria-pressed={tiene('me_sumo') ? 'true' : 'false'} disabled={actuando === 'me_sumo'} onclick={() => toggle('me_sumo')}>
					{tiene('me_sumo') ? `Sumado (${n('me_sumo')})` : 'Me sumo'}
				</button>
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" onclick={irChat}>Comentar</button>
			{:else if posta.categoria === 'servicio'}
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" aria-pressed={tiene('pedir_turno') ? 'true' : 'false'} disabled={actuando === 'pedir_turno'} onclick={() => toggle('pedir_turno')}>
					{tiene('pedir_turno') ? `Turno pedido (${n('pedir_turno')})` : 'Pedir turno'}
				</button>
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" aria-pressed={tiene('recomendar') ? 'true' : 'false'} disabled={actuando === 'recomendar'} onclick={() => toggle('recomendar')}>
					{tiene('recomendar') ? `Recomendado (${n('recomendar')})` : 'Recomendar'}
				</button>
			{:else if posta.categoria === 'lugares'}
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" aria-pressed={tiene('voy') ? 'true' : 'false'} disabled={actuando === 'voy'} onclick={() => toggle('voy')}>
					{tiene('voy') ? `Voy (${n('voy')})` : 'Voy'}
				</button>
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" onclick={irChat}>Preguntar</button>
			{:else}
				<button type="button" class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand" onclick={irChat}>Comentar</button>
			{/if}
			{#if esMia && !posta.resolved}
				<button
					type="button"
					class="min-h-[44px] cursor-pointer px-2 text-body font-semibold text-ink-700 underline underline-offset-4 hover:text-brand"
					onclick={resolver}
				>
					{verboResolver(posta.categoria)}
				</button>
			{/if}
		</div>
	</div>
	<Modal bind:open={modalReporte} title="Reportar posta" onclose={() => (modalReporte = false)}>
		<form
			onsubmit={(e) => {
				e.preventDefault();
				void enviarReporte();
			}}
			class="flex flex-col gap-3"
		>
			<p class="text-body text-ink-700">¿Qué tiene de malo esta posta? Lo revisa el equipo de Posta.</p>
			<Input
				label="Motivo"
				bind:value={motivo}
				placeholder="Ej.: es spam, estafa, contenido ofensivo…"
				required
				maxlength={200}
				error={errorReporte}
			/>
			<p class="text-caption text-ink-600" aria-live="polite">{motivo.trim().length}/200</p>
			<div class="flex justify-end gap-2">
				<Button variant="secondary" size="sm" type="button" onclick={() => (modalReporte = false)}>
					Cancelar
				</Button>
				<Button variant="brand" size="sm" type="submit" loading={enviandoReporte} disabled={enviandoReporte}>
					{enviandoReporte ? 'Enviando…' : 'Enviar reporte'}
				</Button>
			</div>
		</form>
	</Modal>
</article>
