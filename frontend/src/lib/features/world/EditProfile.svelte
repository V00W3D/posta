<script lang="ts">
	import { caida } from '$lib/voz/messages';
	/**
	 * @component EditarPerfil
	 * @description Editor de foto, bio y nombres propios con vista previa,
	 *              contador de bio y toasts. La foto sigue siendo URL pegada
	 *              (decisión MED-01: sin subida de archivo).
	 */
	import { worldApi } from '$lib/features/world/api';
	import { toast } from '$lib/stores/toast.svelte';
	import { esApiError } from '$lib/core/http';
	import { urlFotoMostrable } from '$lib/features/media/api';
	import SubirFoto from '$lib/features/media/SubirFoto.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Field from '$lib/design-system/primitives/Field.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Textarea from '$lib/design-system/primitives/Textarea.svelte';
	import { onMount } from 'svelte';
	import { ACCOUNT_LIMITS } from 'posta-shared';

	let foto = $state('');
	let bio = $state('');
	let nombre = $state('');
	let segundos = $state('');
	let apellidos = $state('');
	let cargando = $state(true);
	let guardando = $state(false);
	let errorFoto = $state<string | null>(null);
	let errorBio = $state<string | null>(null);
	let errorNombres = $state<string | null>(null);

	let vistaPrevia = $derived(urlFotoMostrable(foto.trim() ? foto.trim() : null));
	let restantes = $derived(ACCOUNT_LIMITS.bio.max - bio.length);
	let inicial = $derived(nombre.trim().charAt(0).toUpperCase() || '?');

	const esFotoOk = (u: string): boolean => {
		const t = u.trim();
		if (!t) return true;
		if (t.startsWith('/medios/')) return true;
		return isHttpUrl(t);
	}

	const isHttpUrl = (u: string): boolean => {
		const t = u.trim();
		if (!t) return true;
		const b = t.toLowerCase();
		if (b.startsWith('javascript:') || b.startsWith('data:') || b.startsWith('vbscript:')) return false;
		try {
			const url = new URL(t);
			return url.protocol === 'http:' || url.protocol === 'https:';
		} catch {
			return false;
		}
	}

	const cargar = async () => {
		cargando = true;
		try {
			const [f, b] = await Promise.all([worldApi.miFoto(), worldApi.miBio()]);
			foto = f.foto_url ?? '';
			bio = b.bio ?? '';
			const n = await worldApi.misNombres().catch(() => null);
			if (n) {
				nombre = n.first_name ?? '';
				segundos = (n.middle_names ?? []).join(' ');
				apellidos = (n.last_names ?? []).join(', ');
			}
		} catch {
			toast.show('error', caida('cargar tu perfil'));
		} finally {
			cargando = false;
		}
	}

	// Propósito: valida inline con las mismas reglas del backend, guarda cada
	// campo por su endpoint y avisa con toast. Si falla, muestra el 400 con campo.
	const guardar = async () => {
		errorFoto = foto.trim() && !esFotoOk(foto) ? 'tiene que ser una URL http/https o propia (/medios/…)' : null;
		errorBio = bio.length > ACCOUNT_LIMITS.bio.max ? 'como mucho 280 caracteres' : null;
		const lasts = apellidos
			.split(',')
			.map((s) => s.trim())
			.filter(Boolean);
		errorNombres = !nombre.trim()
			? 'el nombre mide 1 a 100 caracteres'
			: lasts.length === 0
				? 'de 1 a 10 apellidos'
				: null;
		if (errorFoto || errorBio || errorNombres) return;
		guardando = true;
		try {
			await worldApi.guardarFoto(foto.trim());
			await worldApi.guardarBio(bio.trim());
			await worldApi.guardarNombres({
				first_name: nombre.trim(),
				middle_names: segundos
					.split(/\s+/)
					.map((s) => s.trim())
					.filter(Boolean),
				last_names: lasts
			});
			toast.show('success', 'Perfil guardado');
		} catch (e) {
			toast.show('error', esApiError(e) ? e.message : caida('guardar'));
		} finally {
			guardando = false;
		}
	}

	onMount(() => void cargar());
</script>

<section aria-label="Editar mi perfil" class="rounded-md border border-ink-300 bg-paper-raised p-5">
	<h2 class="font-display text-lg font-bold text-ink-900">Mi perfil</h2>
	{#if cargando}
		<p class="mt-2 text-body text-ink-600">Cargando…</p>
	{:else}
		<div class="mt-3 flex items-center gap-3">
			{#if vistaPrevia}
				<img src={vistaPrevia} alt="Vista previa de tu foto" class="h-14 w-14 rounded-full border border-ink-300 object-cover" />
			{:else}
				<span class="flex h-14 w-14 items-center justify-center rounded-full bg-brand font-display text-2xl font-black text-white" aria-hidden="true">{inicial}</span>
			{/if}
			<p class="text-caption text-ink-600">Vista previa de cómo queda tu caja.</p>
		</div>
		<div class="mt-3 flex flex-col gap-3">
			<Field label="Foto (subí un archivo o pegá una URL; vacía la borra)" error={errorFoto ?? undefined}>
				{#snippet children(id)}
					<span id={id}>
						<SubirFoto value={foto} onchange={(u) => (foto = u)} />
					</span>
				{/snippet}
			</Field>
			<Field label="Bio" error={errorBio ?? undefined}>
				{#snippet children(id)}
					<Textarea id={id} bind:value={bio} maxlength={ACCOUNT_LIMITS.bio.max} placeholder="Contá quién sos…" />
				{/snippet}
			</Field>
			<p class="text-caption text-ink-600" aria-live="polite">{restantes} caracteres libres</p>
			<Field label="Nombre" error={errorNombres ?? undefined}>
				{#snippet children(id)}
					<Input id={id} bind:value={nombre} placeholder="Tu nombre" />
				{/snippet}
			</Field>
			<Field label="Segundos nombres (separados por espacio)">
				{#snippet children(id)}
					<Input id={id} bind:value={segundos} placeholder="Opcional" />
				{/snippet}
			</Field>
			<Field label="Apellidos (separados por coma)">
				{#snippet children(id)}
					<Input id={id} bind:value={apellidos} placeholder="Pérez, Gómez" />
				{/snippet}
			</Field>
			<div>
				<Button variant="brand" onclick={() => void guardar()} disabled={guardando}>
					{guardando ? 'Guardando…' : 'Guardar perfil'}
				</Button>
			</div>
		</div>
	{/if}
</section>
