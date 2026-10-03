<!--
TYPE: Functional
ROLE: Adaptador del feed sobre el Papelito único (DIS-04)
RESPONSIBILITY: Lógica de adhesiones/guardado/reporte y delega el dibujo a Papelito
MAIN OPERATION: Renderiza un Papelito tamaño tarjeta con las acciones del feed
-->
<script lang="ts">
	import { caida } from '$lib/voz/mensajes';
	/**
	 * @component FeedCard
	 * @description Adaptador fino: estado y acciones del feed sobre `Papelito`.
	 */
	import { goto } from '$app/navigation';
	import { postasApi, adhesionesApi } from '$lib/features/postas/api';
	import { urlDeCompartir, copiarAlPortapapeles } from '$lib/features/postas/compartir';
	import { verboResolver, verbosDe, ETIQUETAS_VERBO } from '$lib/domain/posta';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import type { Posta } from '$lib/domain/posta';
	import Papelito from '$lib/features/postas/Papelito.svelte';
	import ReportarModal from '$lib/features/postas/ReportarModal.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';

	type Props = {
		posta: Posta;
		onresolver?: () => void;
		onadherir?: () => void;
		onguardar?: () => void;
	};

	let { posta, onresolver, onadherir, onguardar }: Props = $props();

	let conteos = $state<Record<string, number>>({});
	let mias = $state<string[]>([]);
	let modalReporte = $state(false);
	let reportarRef = $state<{ abrir: () => void } | null>(null);
	let cambiandoDisponible = $state(false);
	let borrandose = $state(false);

	$effect(() => {
		conteos = { ...posta.adhesiones };
		mias = [...(posta.mis_adhesiones ?? [])];
	});

	const tiene = (t: string) => mias.includes(t);
	const n = (t: string) => conteos[t] ?? 0;
	let esMia = $derived(session.esAutor(posta.author_id));
	let etiquetaVerbo = $derived((t: string) => (ETIQUETAS_VERBO as Record<string, string>)[t] ?? t);
	// Propósito: el lugar exacto de un evento solo lo ven el autor y
	// quienes marcaron Voy; al resto se les pide marcar Voy primero.
	let puedeVerLugar = $derived(
		posta.categoria !== 'lugares' || esMia || mias.includes('voy')
	);
	let esVenta = $derived(posta.categoria === 'venta_oferta');

	// Propósito: renglones CC de la plantilla con datos reales de la posta.
	// Efecto: hasta 3 pares etiqueta/valor; Papelito los recorta si sobran.
	let renglones = $derived.by(() => {
		const filas: Array<{ etiqueta: string; valor: string }> = [];
		if (esVenta && posta.precio) {
			filas.push({
				etiqueta: 'Precio',
				valor: `${posta.precio}${posta.flex_price ? ' (charlable)' : ''}`
			});
			if (posta.disponible === false) filas.push({ etiqueta: 'Estado', valor: 'No disponible' });
		}
		if (posta.lugar) {
			const et =
				posta.categoria === 'objetos_perdidos'
					? 'Perdido en'
					: posta.categoria === 'lugares' && !puedeVerLugar
						? 'Lugar'
						: 'Lugar';
			filas.push({
				etiqueta: et,
				valor: posta.categoria === 'lugares' && !puedeVerLugar ? 'Privado · marcá Voy para verlo' : posta.lugar
			});
		}
		return filas.slice(0, 3);
	});

	// Propósito: toggle de adhesión con sesión; sin sesión va a /login.
	// Efecto: actualiza el conteo local y avisa al padre.
	const toggle = async (tipo: string, montoVal?: string) => {
		if (!session.getAutenticado()) {
			await goto('/login');
			return;
		}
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
			toast.show('error', e instanceof Error ? e.message : caida('registrar'));
		}
	}

	// Propósito: `ofrecer` lleva monto opcional; se pide con un diálogo
	// simple y el backend valida el decimal (400 si no corresponde).
	// Efecto: adhiere con monto o avisa y no llama.
	const ofrecer = async () => {
		const monto = prompt('¿Cuánto ofrecés? (número mayor a 0, hasta 2 decimales)');
		if (monto === null) return;
		await toggle('ofrecer', monto.trim() || undefined);
	}

	const irChat = () => {
		void goto(`/postas/${posta.id}`);
	}

	const irAutor = () => {
		void goto(`/user/${posta.author_username}`);
	}

	// Propósito: el autor marca Disponible/No disponible (PATCH editar).
	// Efecto: actualiza la posta local y avisa al padre para recargar.
	const cambiarDisponible = async (valor: boolean) => {
		cambiandoDisponible = true;
		try {
			const actualizada = await postasApi.editar(posta.id, { disponible: valor });
			posta.disponible = actualizada.disponible;
			toast.show('success', valor ? 'Marcada disponible' : 'Marcada no disponible');
			onadherir?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('cambiar'));
		} finally {
			cambiandoDisponible = false;
		}
	}

	// Propósito: resolver es idempotente; ante éxito avisa al padre.
	const resolver = async () => {
		try {
			await postasApi.resolver(posta.id);
			toast.show('success', 'Posta resuelta');
			onresolver?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('resolver'));
		}
	}

	// Propósito: guardar es idempotente; sin sesión manda a /login.
	const guardar = async () => {
		if (!session.getAutenticado()) {
			await goto('/login');
			return;
		}
		try {
			if (posta.guardada) await postasApi.desguardar(posta.id);
			else await postasApi.guardar(posta.id);
			posta.guardada = !posta.guardada;
			onguardar?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('guardar'));
		}
	}

	// Propósito: compartir copia el enlace canónico; si hay Web Share la usa.
	const compartir = async () => {
		const url = urlDeCompartir(posta.id);
		try {
			if (typeof navigator.share === 'function') await navigator.share({ url });
			else if (await copiarAlPortapapeles(url)) toast.show('success', 'Enlace copiado');
			else toast.show('error', caida('copiar el enlace'));
		} catch {
			// El usuario cerró el diálogo: no es un error.
		}
	}

	// Propósito: borrar pide confirmación destructiva (UI-37) y pliega la tarjeta 180 ms.
	const borrar = async () => {
		const ok = await confirmDialog
			.request({
				title: '¿Borrar este papelito?',
				message: 'Deja de verse para todos. No se puede deshacer.',
				okLabel: 'Borrar',
				danger: true
			})
			.catch(() => false);
		if (!ok) return;
		borrandose = true;
		try {
			await postasApi.borrar(posta.id);
			toast.show('success', 'Posta borrada');
			onresolver?.();
		} catch (e) {
			borrandose = false;
			toast.show('error', e instanceof Error ? e.message : caida('borrar'));
		}
	}

	const editar = () => {
		void goto(`/postas/${posta.id}/editar`);
	}

	// Propósito: `mas` abre el verbo extra cuando hay más de 2 (hoy: ofrecer o ir al chat).
	const mas = () => {
		const extras = verbosDe(posta.categoria).slice(2);
		if (extras.includes('ofrecer')) void ofrecer();
		else irChat();
	}
</script>

<Papelito
	{posta}
	tamano="tarjeta"
	guardada={posta.guardada}
	{borrandose}
	{esMia}
	misAdhesiones={mias}
	{conteos}
	verbosEtiqueta={etiquetaVerbo}
	{renglones}
	onadherir={(t) => void toggle(t)}
	onmas={mas}
	onguardar={() => void guardar()}
	oncompartir={() => void compartir()}
	onreportar={() => reportarRef?.abrir()}
	oneditar={editar}
	onborrar={() => void borrar()}
	onautor={irAutor}
/>
{#if esVenta && esMia && !posta.resolved}
	<label class="mt-2 inline-flex min-h-[44px] cursor-pointer items-center gap-2 px-2 text-body font-semibold text-ink-700">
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
{#if esMia && !posta.resolved}
	<button
		type="button"
		class="mt-2 inline-flex min-h-[44px] items-center px-3 text-body font-semibold text-ink-700"
		onclick={() => void resolver()}
		aria-label={`${verboResolver(posta.categoria)} la posta «${posta.titulo}»`}
	>
		{verboResolver(posta.categoria)}
	</button>
{/if}
<ReportarModal
	bind:this={reportarRef}
	bind:open={modalReporte}
	objetoTipo="posta"
	objetoId={posta.id}
	titulo="Reportar posta"
/>
