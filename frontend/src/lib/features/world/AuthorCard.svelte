<script lang="ts">
/**
 * @component AuthorCard
 * @description Tarjeta de autora (REL-01): foto, nombre, bio recortada,
 * admiración, lazo y pareja, con acciones (seguir, mejor amigo, pareja,
 * ver perfil, reportar a la persona). Reutiliza Modal.
 *
 * @prop {string} username - Dueña de la tarjeta.
 * @prop {boolean} open - Apertura (bindeable).
 */
import { goto } from '$app/navigation';
import { worldApi } from '$lib/features/world/api';
import type { Tie, PerfilPublico } from '$lib/features/world/api';
import { session } from '$lib/stores/session.svelte';
import { toast } from '$lib/stores/toast.svelte';
import { ReportModal as ReportPersonModal } from '$lib/features/posts';
import Modal from '$lib/design-system/primitives/Modal.svelte';
import Button from '$lib/design-system/primitives/Button.svelte';
import Avatar from '$lib/design-system/primitives/Avatar.svelte';
import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';
import IconButton from '$lib/design-system/primitives/IconButton.svelte';

type Props = {
	username: string;
	open: boolean;
};

let { username, open = $bindable(false) }: Props = $props();

let profile = $state<PerfilPublico | null>(null);
let tie = $state<Tie | null>(null);
let loading = $state(false);
let busy = $state(false);
let bioOpen = $state(false);
let reportOpen = $state(false);

const ownName = $derived(session.isAuthenticated() ? session.getUsername().toLowerCase() : '');
const isOwn = $derived(username.toLowerCase() === ownName);

// Propósito: la tarjeta carga perfil + vínculo al abrirse; sin sesión
// muestra el perfil y manda a login en la primera acción.
const load = async () => {
	if (!open || !username) return;
	loading = true;
	profile = null;
	tie = null;
	bioOpen = false;
	try {
		const [p, t] = await Promise.all([
			worldApi.perfilDe(username),
			session.isAuthenticated() ? worldApi.vinculoDe(username) : Promise.resolve(null)
		]);
		profile = p;
		tie = t;
	} catch {
		profile = null;
	} finally {
		loading = false;
	}
};
$effect(() => {
	if (open) void load();
});

// Propósito: alternar seguir/dejar con el estado real del vínculo.
const toggleFollow = async () => {
	if (busy || !tie) return;
	busy = true;
	try {
		if (tie.estado === 'ninguno') {
			tie = await worldApi.seguirA(username);
			toast.show('success', tie.estado === 'pendiente' ? 'Solicitud enviada' : 'Ahora lo seguís');
		} else {
			await worldApi.dejarDeSeguir(username);
			tie = await worldApi.vinculoDe(username);
			toast.show('success', 'Dejaste de seguirlo');
		}
	} catch (e) {
		toast.error(e, 'seguir');
	} finally {
		busy = false;
	}
};

// Propósito: pedir/aceptar amistad o terminarla (camino bilateral, sin seguir).
const toggleFriend = async () => {
	if (busy || !tie) return;
	busy = true;
	const accepting = tie.pidenAmistad;
	const cancelling = tie.amistad === 'pendiente' && !tie.pidenAmistad;
	try {
		if (tie.amistad === 'nada') {
			tie = await worldApi.requestFriend(username);
			toast.show('success', accepting ? 'Ahora son amigos' : 'Solicitud de amistad enviada');
		} else {
			tie = await worldApi.dropFriend(username);
			toast.show('success', cancelling ? 'Pedido cancelado' : 'Amistad terminada');
		}
	} catch (e) {
		toast.error(e, 'amistad');
	} finally {
		busy = false;
	}
};

// Propósito: pedir/aceptar mejores o bajar a amigos (requiere amistad).
const toggleBest = async () => {
	if (busy || !tie) return;
	busy = true;
	const accepting = tie.askBest;
	const cancelling = tie.best === 'pendiente' && !tie.askBest;
	try {
		if (tie.best === 'mejores') {
			tie = await worldApi.dropBest(username);
			toast.show('success', 'Volvieron a ser amigos');
		} else if (cancelling) {
			tie = await worldApi.dropBest(username);
			toast.show('success', 'Pedido cancelado');
		} else {
			tie = await worldApi.requestBest(username);
			toast.show('success', accepting ? 'Ahora son mejores amigos' : 'Pedido de mejores enviado');
		}
	} catch (e) {
		toast.error(e, 'mejores amigos');
	} finally {
		busy = false;
	}
};

// Propósito: pedir pareja (handshake) o romperla en ambos sentidos.
const togglePartner = async () => {
	if (busy || !tie) return;
	busy = true;
	try {
		if (tie.lazo === 'pareja') {
			tie = await worldApi.dropPartner(username);
			toast.show('success', 'Pareja terminada');
		} else if (tie.askPartner) {
			tie = await worldApi.requestPartner(username);
			toast.show('success', 'Ahora son pareja');
		} else if (tie.pareja === 'pendiente') {
			tie = await worldApi.dropPartner(username);
			toast.show('success', 'Pedido cancelado');
		} else {
			tie = await worldApi.requestPartner(username);
			toast.show('success', 'Pedido de pareja enviado');
		}
	} catch (e) {
		toast.error(e, 'pareja');
	} finally {
		busy = false;
	}
};

const goProfile = () => {
	open = false;
	void goto(`/user/${username}`);
};

const closeCard = () => {
	open = false;
};

/** Botones-icono reales: 48px, fondo y borde como cualquier botón. */
const btnReal = 'h-12 w-12 border border-ink-400 bg-paper-raised hover:bg-ink-100';
</script>


	{#snippet accion(icono: IconName, etiqueta: string, alTocar: (e: MouseEvent) => void, fondo?: string, tinta?: string)}
		<IconButton icon={icono} label={etiqueta} tamano={20} extra={btnReal} bg={fondo} color={tinta} onclick={alTocar} />
	{/snippet}
<Modal bind:open onclose={() => (open = false)}>

	{#if loading}
		<p class="text-body text-ink-700">Cargando…</p>
	{:else if !profile}
		<p class="text-body text-ink-700">No se pudo cargar el perfil.</p>
	{:else}
		<div class="flex flex-col gap-4">
			<div class="flex items-start justify-between gap-3">
				<div class="flex items-center gap-3">
				<Avatar username={profile.username} fotoUrl={profile.foto_url} tamano={64} />
				<div class="min-w-0">
					<p class="font-display truncate text-display-sm font-semibold text-ink-900">
						{profile.nombre ?? `@${profile.username}`}
					</p>
					<p class="truncate text-caption text-ink-600">@{profile.username}</p>
					{#if tie && !isOwn}
						{@const lvl = tie.lazo === 'pareja' ? 3 : tie.lazo === 'mejores' ? 2 : tie.lazo === 'amigos' ? 1 : 0}
						<div class="mt-2 flex items-center gap-1" aria-label="Cadena">
							{#if lvl > 0}
							{#each [{ icon: 'HandHeart', color: 'var(--color-success-soft)', ink: 'var(--color-success)' }, { icon: 'BadgeCheck', color: 'var(--color-warning-soft)', ink: 'var(--color-warning)' }, { icon: 'Heart', color: 'var(--color-danger-soft)', ink: 'var(--color-danger)' }] as s, i (s.icon)}
								{#if i > 0}<span class="h-px w-4 {lvl >= i + 1 ? '' : 'opacity-40'}" style="background: {lvl >= i + 1 ? 'var(--color-ink-900)' : 'var(--color-ink-300)'}"></span>{/if}
								<span
									class="flex h-9 w-9 items-center justify-center border"
									style="background: {lvl >= i + 1 ? s.color : 'var(--color-paper-raised)'}; color: {lvl >= i + 1 ? s.ink : 'var(--color-ink-400)'}; border-color: {lvl >= i + 1 ? s.ink : 'var(--color-ink-300)'};"
								>
									<Icon name={s.icon as 'Heart'} tamano={20} decorativo />
								</span>
							{/each}
							{/if}
							{#if lvl > 0}
								<span class="ml-1 text-caption font-bold text-ink-900">
									{lvl === 3 ? 'Pareja' : lvl === 2 ? 'Mejores' : 'Amigos'}
								</span>
							{:else if tie.pidenAmistad}
								<span class="ml-1 text-caption font-bold text-ink-900">Te pidió amistad</span>
							{:else if tie.amistad === 'pendiente' || tie.best === 'pendiente' || tie.pareja === 'pendiente'}
								<span class="ml-1 text-caption font-bold text-ink-900">Pedido enviado</span>
							{:else if tie.admiracion === 'fanatico'}
								<span class="ml-1 text-caption font-bold text-ink-900">Fanático</span>
							{:else if tie.admiracion === 'admirador'}
								<span class="ml-1 text-caption font-bold text-ink-900">Admirador</span>
							{:else if tie.estado === 'sigue'}
								<span class="ml-1 text-caption font-bold text-ink-900">Seguidor</span>
							{/if}
						</div>
					{/if}
				</div>
			</div>

			<div class="flex shrink-0 items-center gap-2">
					{#if !isOwn}
						{@render accion('Flag', 'Reportar', () => (reportOpen = true))}
					{/if}
					{@render accion('X', "Cerrar", closeCard, undefined, undefined)}
			</div>
			</div>
			{#if profile.bio?.trim()}
				<div>
					<p class="text-body break-words whitespace-pre-line text-ink-800 {bioOpen ? '' : 'line-clamp-3'}">
						{profile.bio.trim()}
					</p>
					{#if profile.bio.trim().length > 140}
						<button
							type="button"
							class="mt-0.5 text-caption font-semibold text-ink-700 underline"
							onclick={() => (bioOpen = !bioOpen)}
						>
							{bioOpen ? 'Ver menos' : 'Ver más'}
						</button>
					{/if}
				</div>
			{/if}
			{#if !isOwn}
				<div class="flex flex-wrap items-center gap-2 border-t border-ink-200 pt-4">
					{#if session.isAuthenticated() && tie}
						{#if tie.lazo === 'nada'}
							{@render accion('HandHeart', busy ? 'Guardando…' : tie.estado === 'sigue' ? 'Siguiendo (tocá para dejar)' : tie.estado === 'pendiente' ? 'Solicitud pendiente (tocá para cancelar)' : 'Seguir', toggleFollow, tie.estado !== 'ninguno' ? 'var(--color-brand)' : undefined, tie.estado !== 'ninguno' ? 'var(--color-paper)' : 'var(--color-ink-900)')}
							{@render accion('UserPlus', tie.pidenAmistad ? 'Aceptar amistad' : tie.amistad === 'pendiente' ? 'Pedido enviado (tocá para cancelar)' : 'Añadir amigo', toggleFriend, tie.amistad !== 'nada' || tie.pidenAmistad ? 'var(--color-success)' : undefined, tie.amistad !== 'nada' || tie.pidenAmistad ? 'var(--color-paper)' : 'var(--color-ink-900)')}
						{:else if tie.lazo === 'amigos'}
							{@render accion('BadgeCheck', tie.askBest ? 'Aceptar mejores' : tie.best === 'pendiente' ? 'Pedido enviado (tocá para cancelar)' : 'Pedir mejores', toggleBest, tie.best !== 'nada' || tie.askBest ? 'var(--color-warning)' : undefined, tie.best !== 'nada' || tie.askBest ? 'var(--color-paper)' : 'var(--color-ink-900)')}
							{@render accion('UserPlus', "Amigos (tocá para terminar)", toggleFriend, "var(--color-success)", "var(--color-paper)")}
						{:else if tie.lazo === 'mejores'}
							{@render accion('BadgeCheck', "Mejores (tocá para bajar a amigos)", toggleBest, "var(--color-warning)", "var(--color-paper)")}
							{@render accion('UserPlus', "Amigos (tocá para terminar)", toggleFriend, "var(--color-success)", "var(--color-paper)")}
						{:else}
							{@render accion('Heart', "Pareja (tocá para terminar)", togglePartner, "var(--color-danger)", "var(--color-paper)")}
						{/if}
						{#if tie.lazo === 'mejores' || tie.pareja === 'pendiente' || tie.askPartner}
							<!-- Solo con lazo mejores: un seguidor nunca ve el corazón. -->
							{@render accion('Heart', tie.askPartner ? 'Aceptar pareja' : tie.pareja === 'pendiente' ? 'Pedido enviado (tocá para cancelar)' : 'Pedir pareja', togglePartner, tie.pareja === 'pendiente' || tie.askPartner ? 'var(--color-danger)' : undefined, tie.pareja === 'pendiente' || tie.askPartner ? 'var(--color-paper)' : 'var(--color-ink-900)')}
						{/if}
					{:else}
						{@render accion('HandHeart', "Seguir", goProfile, undefined, "var(--color-ink-900)")}
					{/if}
					<Button variant="secondary" size="lg" onclick={goProfile}>Ver perfil</Button>
				</div>
			{:else}
				<div class="flex flex-wrap items-center gap-2 border-t border-ink-200 pt-4">
					<Button variant="secondary" size="lg" onclick={goProfile}>Ver perfil</Button>
				</div>
			{/if}
		</div>
	{/if}
</Modal>
<ReportPersonModal
	bind:open={reportOpen}
	objectType="perfil"
	objectId={profile?.user_id ?? ''}
	titulo="Reportar a @{username}"
/>
