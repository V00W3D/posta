<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component BloquearModal
	 * @description Ventana de bloqueo (UI-20): avatar y @usuario, lo que pasa
	 *              al bloquear en 3 viñetas, Cancelar (foco inicial) y
	 *              Bloquear (danger), con alternativa visible "Mejor silenciar".
	 *              Reutiliza Modal; mientras envía es bloqueante.
	 *
	 * @prop {boolean} open - Apertura (bindeable).
	 * @prop {string} username - Usuario a bloquear.
	 * @prop {string|null} fotoUrl - Avatar del usuario (opcional).
	 * @prop {() => Promise<void>} onbloquear - Acción de bloquear.
	 * @prop {() => Promise<void>} [onsilenciar] - Acción alternativa de silenciar.
	 */
	import { toast } from '$lib/stores/toast.svelte';
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';

	type Props = {
		open: boolean;
		username: string;
		fotoUrl?: string | null;
		onbloquear: () => Promise<void>;
		onsilenciar?: () => Promise<void>;
	};

	let { open = $bindable(false), username, fotoUrl = null, onbloquear, onsilenciar }: Props =
		$props();

	let enviando = $state(false);

	// Propósito: bloquea sin doble envío; mientras envía, Esc y fondo no
	// cierran. Si falla, muestra el error con toast y deja reintentar.
	const bloquear = async () => {
		if (enviando) return;
		enviando = true;
		try {
			await onbloquear();
			open = false;
			toast.show('success', `Bloqueaste a @${username}`);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('bloquear.'));
		} finally {
			enviando = false;
		}
	}

	// Propósito: silencia como alternativa suave y cierra la ventana.
	// Si falla, muestra el error con toast.
	const silenciar = async () => {
		if (!onsilenciar || enviando) return;
		enviando = true;
		try {
			await onsilenciar();
			open = false;
			toast.show('success', `Silenciaste a @${username}`);
		} catch (e) {
			toast.show('error', e instanceof Error ? e.message : caida('silenciar.'));
		} finally {
			enviando = false;
		}
	}

	const cerrar = () => {
		if (enviando) return;
		open = false;
	}
</script>

<Modal bind:open title="Bloquear a @{username}" bloqueante={enviando} onclose={cerrar}>
	<div class="flex flex-col gap-4">
		<div class="flex items-center gap-3">
			{#if fotoUrl}
				<img src={fotoUrl} alt="Foto de @{username}" class="h-12 w-12 rounded-full object-cover" />
			{:else}
				<span
					class="flex h-12 w-12 items-center justify-center rounded-full bg-ink-300 text-body font-bold text-ink-700"
					aria-hidden="true"
				>
					{username.slice(0, 1).toUpperCase()}
				</span>
			{/if}
			<p class="text-body font-bold text-ink-900">@{username}</p>
		</div>
		<ul class="flex list-disc flex-col gap-1 pl-5 text-body text-ink-700">
			<li>No podrá ver tus postas ni escribirte</li>
			<li>Dejan de seguirse</li>
			<li>No se entera</li>
		</ul>
		{#if onsilenciar}
			<p class="text-body text-ink-700">
				¿Solo te molesta lo que publica?
				<button
					type="button"
					class="cursor-pointer text-brand hover:underline"
					disabled={enviando}
					onclick={() => void silenciar()}
				>
					Mejor silenciar
				</button>
			</p>
		{/if}
		<div class="flex justify-end gap-2">
			<Button variant="secondary" size="sm" autofocus disabled={enviando} onclick={cerrar}>
				Cancelar
			</Button>
			<Button variant="danger" size="sm" loading={enviando} disabled={enviando} onclick={() => void bloquear()}>
				{enviando ? 'Bloqueando…' : 'Bloquear'}
			</Button>
		</div>
	</div>
</Modal>
