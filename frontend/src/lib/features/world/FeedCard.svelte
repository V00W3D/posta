<!--
TYPE: Functional
ROLE: Adaptador del feed sobre el Papelito único (DIS-04)
RESPONSIBILITY: Lógica de adhesiones/guardado/reporte y delega el dibujo a Papelito
MAIN OPERATION: Renderiza un Papelito tamaño tarjeta con las acciones del feed
-->
<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component FeedCard
	 * @description Adaptador fino: estado y acciones del feed sobre `Papelito`.
	 */
	import { goto } from '$app/navigation';
	import { postasApi, adhesionesApi } from '$lib/features/posts/api';
	import { urlDeCompartir, copiarAlPortapapeles } from '$lib/features/posts/share';
	import { verboResolver, verbsOf, VERB_LABELS } from '$lib/domain/post';
	import { session } from '$lib/stores/session.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import type { Post } from '$lib/domain/post';
	import PostNote from '$lib/features/posts/PostNote.svelte';
	import ReportarModal from '$lib/features/posts/ReportModal.svelte';
	import { confirmDialog } from '$lib/design-system/primitives/confirm.svelte';

	type Props = {
		posta: Post;
		onresolver?: () => void;
		onadherir?: () => void;
		onguardar?: () => void;
	};

	let { posta, onresolver, onadherir, onguardar }: Props = $props();

	let counts = $state<Record<string, number>>({});
	let myResponses = $state<string[]>([]);
	let reportModal = $state(false);
	let reportRef = $state<{ abrir: () => void } | null>(null);
	let cambiandoDisponible = $state(false);
	let isDeleting = $state(false);

	$effect(() => {
		counts = { ...posta.adhesiones };
		myResponses = [...(posta.mis_adhesiones ?? [])];
	});

	const tiene = (t: string) => myResponses.includes(t);
	const n = (t: string) => counts[t] ?? 0;
	let isMine = $derived(session.esAutor(posta.author_id));
	let etiquetaVerbo = $derived((t: string) => (VERB_LABELS as Record<string, string>)[t] ?? t);
	// Propósito: el lugar exacto de un evento solo lo ven el autor y
	// quienes marcaron Voy; al resto se les pide marcar Voy primero.
	let puedeVerLugar = $derived(
		posta.categoria !== 'lugares' || isMine || myResponses.includes('voy')
	);
	let esVenta = $derived(posta.categoria === 'venta_oferta');

	// Propósito: renglones CC de la plantilla con datos reales de la posta.
	// Efecto: hasta 3 pares etiqueta/valor; Papelito los recorta si sobran.
	let rows = $derived.by(() => {
		const entries: Array<{ label: string; value: string }> = [];
		if (esVenta && posta.precio) {
			entries.push({
				label: 'Precio',
				value: `${posta.precio}${posta.flex_price ? ' (charlable)' : ''}`
			});
			if (posta.disponible === false) entries.push({ label: 'Estado', value: 'No disponible' });
		}
		if (posta.lugar) {
			const et =
				posta.categoria === 'objetos_perdidos'
					? 'Perdido en'
					: posta.categoria === 'lugares' && !puedeVerLugar
						? 'Lugar'
						: 'Lugar';
			entries.push({
				label: et,
				value: posta.categoria === 'lugares' && !puedeVerLugar ? 'Privado · marcá Voy para verlo' : posta.lugar
			});
		}
		return entries.slice(0, 3);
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
				myResponses = myResponses.filter((x) => x !== tipo);
				counts = { ...counts, [tipo]: Math.max(0, n(tipo) - 1) };
			} else {
				await adhesionesApi.adherir(posta.id, tipo, montoVal);
				myResponses = [...myResponses, tipo];
				counts = { ...counts, [tipo]: n(tipo) + 1 };
			}
			onadherir?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('registrar'));
		}
	}

	// Propósito: `ofrecer` lleva monto opcional; se pide con un diálogo
	// simple y el backend valida el decimal (400 si no corresponde).
	// Efecto: adhiere con monto o avisa y no llama.
	const offerAmount = async () => {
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
	const resolvePost = async () => {
		try {
			await postasApi.resolver(posta.id);
			toast.show('success', 'Posta resuelta');
			onresolver?.();
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('resolver'));
		}
	}

	// Propósito: guardar es idempotente; sin sesión manda a /login.
	const savePost = async () => {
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
	const sharePost = async () => {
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
	const deletePost = async () => {
		const ok = await confirmDialog
			.request({
				title: '¿Borrar este papelito?',
				message: 'Deja de verse para todos. No se puede deshacer.',
				okLabel: 'Borrar',
				danger: true
			})
			.catch(() => false);
		if (!ok) return;
		isDeleting = true;
		try {
			await postasApi.borrar(posta.id);
			toast.show('success', 'Posta borrada');
			onresolver?.();
		} catch (e) {
			isDeleting = false;
			toast.show('error', e instanceof Error ? e.message : caida('borrar'));
		}
	}

	const editPost = () => {
		void goto(`/postas/${posta.id}/editar`);
	}

	// Propósito: `mas` abre el verbo extra cuando hay más de 2 (hoy: ofrecer o ir al chat).
	const mas = () => {
		const extras = verbsOf(posta.categoria).slice(2);
		if (extras.includes('ofrecer')) void offerAmount();
		else irChat();
	}
</script>

<PostNote
	post={posta}
	size="tarjeta"
	saved={posta.guardada}
	isDeleting={isDeleting}
	isMine={isMine}
	myResponses={myResponses}
	counts={counts}
	verbLabels={etiquetaVerbo}
	rows={rows}
	onRespond={(t) => void toggle(t)}
	onMore={mas}
	onSave={() => void savePost()}
	onShare={() => void sharePost()}
	onReport={() => reportRef?.abrir()}
	onEdit={editPost}
	onDelete={() => void deletePost()}
	onAuthor={irAutor}
/>
{#if esVenta && isMine && !posta.resolved}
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
{#if isMine && !posta.resolved}
	<button
		type="button"
		class="mt-2 inline-flex min-h-[44px] items-center px-3 text-body font-semibold text-ink-700"
		onclick={() => void resolvePost()}
		aria-label={`${verboResolver(posta.categoria)} la posta «${posta.titulo}»`}
	>
		{verboResolver(posta.categoria)}
	</button>
{/if}
<ReportarModal
	bind:this={reportRef}
	bind:open={reportModal}
	objetoTipo="posta"
	objetoId={posta.id}
	titulo="Reportar posta"
/>
