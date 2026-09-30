<script lang="ts">
	/**
	 * @component FeedCard
	 * @description Tarjeta del feed: cabecera + FeedCardCuerpo + FeedCardVerbos.
	 */
	import { goto } from '$app/navigation';
	import { postasApi, adhesionesApi } from '$lib/features/postas/api';
	import { verboResolver, porVencer, verbosDe, ETIQUETAS_VERBO } from '$lib/domain/posta';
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
	import ReportarModal from '$lib/features/postas/ReportarModal.svelte';
	import EmpresaBadge from '$lib/features/world/EmpresaBadge.svelte';
	import FeedCardCuerpo from '$lib/features/world/FeedCardCuerpo.svelte';
	import FeedCardVerbos from '$lib/features/world/FeedCardVerbos.svelte';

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
	let reportarRef = $state<{ abrir: () => void } | null>(null);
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
	// Propósito: qué verbos muestra cada categoría lo decide la tabla única
	// de posta-shared (verbosDe); acá solo se renderiza, no se duplica.
	let verbos = $derived(verbosDe(posta.categoria));
	let etiquetaVerbo = $derived((t: string) => (ETIQUETAS_VERBO as Record<string, string>)[t] ?? t);

	function metricaDe(cat: string, p: Posta, c: Record<string, number>): string {
		const vistas = `${p.vistas ?? 0} vistas`;
		const g = (t: string) => c[t] ?? 0;
		if (cat === 'venta_oferta') return `${p.n_mensajes ?? 0} preguntas · ${g('interesa')} interesados · ${vistas}`;
		if (cat === 'objetos_perdidos') return `${g('lo_vi')} vistos · ${g('lo_tengo')} lo tienen · ${vistas}`;
		if (cat === 'alerta_reporte') return `${g('confirmo')} confirman · ${vistas}`;
		if (cat === 'ayuda_mutua') return `${g('puedo_ayudar')} ayudan · ${g('difundir')} difunden · ${vistas}`;
		if (cat === 'propuesta') return `${g('me_sumo')} sumados · ${vistas}`;
		if (cat === 'servicio') return `${g('pedir_turno')} turnos · ${g('recomendar')} recomiendan · ${vistas}`;
		if (cat === 'lugares') return `${g('voy')} van · ${vistas}`;
		return vistas;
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

	// Propósito: `ofrecer` lleva monto opcional; se pide con un diálogo
	// simple y el backend valida el decimal (400 si no corresponde).
	// Efecto: adhiere con monto o avisa y no llama.
	async function ofrecer() {
		const monto = prompt('¿Cuánto ofrecés? (número mayor a 0, hasta 2 decimales)');
		if (monto === null) return;
		await toggle('ofrecer', monto.trim() || undefined);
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

	// Propósito: abre el modal único de reporte; sin sesión manda a /login.
	// Efecto: delega el reseteo y el envío al componente ReportarModal.
	function abrirReporte() {
		reportarRef?.abrir();
	}
</script>

<article
	aria-label={`Posta de ${posta.author_username}: ${posta.titulo}`}
	class="border border-ink-300 bg-paper-raised {posta.resolved ? 'opacity-60' : ''}"
	style:border-top={`6px solid ${acento}`}
>
	<div class="p-4">
		<div class="flex items-center gap-2">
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
			{#if posta.visibilidad && posta.visibilidad !== 'publica'}<span title="Visibilidad: {posta.visibilidad}" aria-label="Contenido no público"> 🔒</span>{/if}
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
		</div>

		<FeedCardCuerpo
			{posta}
			{metrica}
			{puedeVerLugar}
			{esVenta}
			{esFlex}
			{noDisponible}
			{esMia}
			{cambiandoDisponible}
			{n}
			ondisponible={(v) => void cambiarDisponible(v)}
		/>

		<FeedCardVerbos
			{verbos}
			{esMia}
			resuelta={posta.resolved}
			resolverLabel={verboResolver(posta.categoria)}
			{tiene}
			{n}
			etiqueta={etiquetaVerbo}
			{actuando}
			ontoggle={(t) => void toggle(t)}
			onofrecer={() => void ofrecer()}
			onchat={irChat}
			onresolver={() => void resolver()}
		/>
	</div>
	<ReportarModal
		bind:this={reportarRef}
		bind:open={modalReporte}
		objetoTipo="posta"
		objetoId={posta.id}
		titulo="Reportar posta"
	 />
</article>
