<script lang="ts">
	import { caida, ERROR_GROUP_NAME, ERROR_GROUP_SLUG, slugOcupadoCon } from '$lib/voz/messages';
	/**
	 * @component GruposNuevoPage
	 * @description Crear grupo (UI-24): tarjeta central de 560 px (nombre,
	 * @slug con disponibilidad en vivo, descripción, foto, tipo
	 * Público/Privado y reglas) con botón amarillo Crear grupo.
	 * Al terminar: pantalla de éxito con enlace a ver el grupo.
	 */
	import { goto } from '$app/navigation';
	import { worldApi } from '$lib/features/world/api';
	import { session } from '$lib/stores.svelte';
	import { toast } from '$lib/stores.svelte';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Textarea from '$lib/design-system/primitives/Textarea.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import UploadPhoto from '$lib/features/media/UploadPhoto.svelte';
	import { normalizarSlug, sugerenciaDeError, sugerirSlug, validarSlugGrupo } from '$lib/features/world/logic';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { ACCOUNT_LIMITS, GROUP_LIMITS } from '$lib/contracts/limits';

	let name = $state('');
	let slug = $state('');
	let bio = $state('');
	let foto = $state('');
	let visibilidad = $state('publico');
	let reglas = $state('');
	let creando = $state(false);
	let error = $state<string | null>(null);
	let sugerencia = $state<string | null>(null);
	let veredicto = $derived(validarSlugGrupo(slug));
	let consultando = $state(false);
	let disponible: boolean | null = $state(null);
	let debounce: ReturnType<typeof setTimeout> | null = $state(null);
	let creado: { slug: string } | null = $state(null);

	// Propósito: disponibilidad en vivo (200 = ocupado, 404 = libre);
	// con debounce para no pegar a la API en cada tecla.
	const alCambiarSlug = (v: string) => {
		slug = v;
		disponible = null;
		if (debounce) clearTimeout(debounce);
		if (!validarSlugGrupo(v).ok) return;
		const s = normalizarSlug(v);
		debounce = setTimeout(async () => {
			consultando = true;
			try {
				await worldApi.groupOf(s);
				disponible = false;
			} catch (e) {
				if (e instanceof Error && 'status' in e && (e as { status: number }).status === 404)
					disponible = true;
				else disponible = null;
			} finally {
				consultando = false;
			}
		}, 400);
	}

	// Propósito: crear el grupo para la pantalla de éxito.
	// El POST no acepta visibilidad: si pidió privado se aplica con PATCH
	// (el dueño puede editar). El 409 trae sugerencia libre clicable.
	const crear = async (e: Event) => {
		e.preventDefault();
		error = null;
		sugerencia = null;
		if (!session.isAuthenticated()) {
			void goto('/login?redirect=/grupos/nuevo');
			return;
		}
		const v = validarSlugGrupo(slug);
		if (!v.ok || !name.trim()) {
			error = v.mensaje ?? ERROR_GROUP_NAME;
			return;
		}
		if (disponible === false) {
			error = ERROR_GROUP_SLUG;
			return;
		}
		creando = true;
		try {
			const s = normalizarSlug(slug);
			const r = await worldApi.crearGrupo({
				slug: s,
				nombre: name.trim(),
				bio: bio.trim() ? bio.trim() : undefined,
				foto_url: foto.trim() ? foto.trim() : undefined,
				tipo: 'comunidad'
			});
			if (visibilidad === 'privado') {
				try {
					await worldApi.editarGrupo(r.slug, { visibilidad: 'privado' });
				} catch {
					// El grupo ya existe; el tipo se ajusta en Administrar.
				}
			}
			creado = { slug: r.slug };
			toast.show('success', 'Grupo creado');
		} catch (e) {
			const s = sugerenciaDeError(e);
			if (s) {
				sugerencia = s;
				error = slugOcupadoCon(s);
			} else {
				error = e instanceof Error ? e.message : caida('crear el grupo. Reintentá.');
			}
		} finally {
			creando = false;
		}
	}
</script>

<svelte:head><title>Crear grupo — Posta</title></svelte:head>

<section class="mx-auto w-full max-w-reading px-3 py-6">
	<div class="flex min-h-[44px] items-center justify-between gap-2">
		<button
			type="button"
			class="min-h-[44px] cursor-pointer text-caption font-bold underline hover:text-brand"
			onclick={() => goto('/feed')}
		>
			<Icon name="ArrowLeft" /> Cancelar
		</button>
		<p class="text-caption font-black tracking-widest text-ink-600">Crear un grupo</p>
	</div>

	{#if creado}
		<!-- Pantalla de éxito. -->
		<section class="round-lg mt-4 border border-ink-300 bg-paper-raised p-6 text-center" aria-label="Grupo creado">
			<p class="text-6xl" aria-hidden="true"><Icon name="Users" tamano={24} /></p>
			<h1 class="mt-2 font-display text-2xl font-black text-ink-900">¡Grupo creado!</h1>
			<p class="mt-1 text-body text-ink-700">Tu grupo <strong>@{creado.slug}</strong> ya está listo.</p>
			<div class="mt-4 flex flex-col justify-center gap-2 sm:flex-row">
				<Button variant="brand" onclick={() => goto(`/grupo/${encodeURIComponent(creado?.slug ?? '')}`)}>Ver el grupo</Button>
			</div>
		</section>
	{:else}
		<section class="round-lg mt-4 border border-ink-300 bg-paper-raised p-4" aria-label="Crear grupo">
			<h1 class="font-display text-2xl font-black text-ink-900">Crear grupo</h1>
			<p class="mt-1 text-body text-ink-600">Tu comunidad con su propio espacio.</p>
			<form class="mt-4 flex flex-col gap-4" onsubmit={crear}>
				<Input label="Nombre" bind:value={name} placeholder="Ej.: Club de lectura" maxlength={GROUP_LIMITS.nombre.max} required />
				<div>
					<Input
						label="@slug"
						value={slug}
						oninput={(e) => alCambiarSlug((e.currentTarget as HTMLInputElement).value)}
						placeholder="club-de-lectura"
						required
					/>
					{#if slug && !veredicto.ok}
						<p class="mt-1 text-caption text-danger" role="alert">{veredicto.mensaje}</p>
					{:else if consultando}
						<p class="mt-1 text-caption text-ink-600">Buscando…</p>
					{:else if disponible === true}
						<p class="mt-1 font-bold text-caption text-brand" role="status"><Icon name="Check" /> Disponible</p>
					{:else if disponible === false}
						<p class="mt-1 text-caption text-danger" role="alert">
							Ocupado. Probá con @{sugerirSlug(slug)}.
						</p>
					{/if}
				</div>
				<Textarea label="Descripción" bind:value={bio} maxlength={ACCOUNT_LIMITS.bio.max} rows={3} placeholder="De qué se trata el grupo…" />
				<div>
					<span class="mb-1 block text-body font-bold text-ink-900" id="foto-label">Foto</span>
					<UploadPhoto value={foto} onchange={(u) => (foto = u)} />
				</div>
				<Select
					label="Tipo"
					bind:value={visibilidad}
					options={[
						{ value: 'publico', label: 'Público — cualquiera lo ve y pide unirse' },
						{ value: 'privado', label: 'Privado — solo miembros ven sus publicaciones' }
					]}
				/>
				<Textarea label="Reglas (opcional)" bind:value={reglas} maxlength={500} rows={3} placeholder="Ej.: nada de spam, avisá si ya no está disponible…" />
				{#if reglas.trim()}
					<p class="text-caption text-ink-600">Las reglas viajan con el grupo cuando la API las soporte; hoy se crean name, @slug, descripción, foto y tipo.</p>
				{/if}
				{#if sugerencia}
					<p class="mt-2">
						<button
							type="button"
							class="min-h-[44px] cursor-pointer text-body font-bold underline hover:text-brand"
							onclick={() => {
								slug = sugerencia ?? slug;
								disponible = null;
								sugerencia = null;
								error = null;
							}}
						>
							Usar @{sugerencia}
						</button>
					</p>
				{/if}
				{#if error}
					<p class="text-body text-danger" role="alert">{error}</p>
				{/if}
				<Button variant="brand" type="submit" loading={creando} disabled={!name.trim() || !veredicto.ok}>
					{creando ? 'Creando…' : 'Crear grupo'}
				</Button>
			</form>
		</section>
	{/if}
</section>
