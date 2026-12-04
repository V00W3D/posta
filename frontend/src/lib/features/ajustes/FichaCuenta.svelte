<script lang="ts">
	/**
	 * @component FichaCuenta
	 * @description Mis datos en /ajustes: la cuenta entera en un solo lugar.
	 * Se ve todo (menos la contraseña) y se edita acá mismo, foto incluida.
	 */
	import { onMount } from 'svelte';
	import { datosApi, type FichaCuenta as Ficha } from '$lib/features/cuenta';
	import { displayablePhotoUrl, UploadPhoto } from '$lib/features/medios';
	import { toast } from '$lib/stores.svelte';
	import { session } from '$lib/stores.svelte';
	import { formatDate } from '$lib/utils';
	import { ACCOUNT_LIMITS } from '$lib/contracts/limits';
	import SettingsSection from '$lib/diseno/primitives/SettingsSection.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import Input from '$lib/diseno/primitives/Input.svelte';
	import Select from '$lib/diseno/primitives/Select.svelte';
	import Textarea from '$lib/diseno/primitives/Textarea.svelte';
	import Avatar from '$lib/diseno/primitives/Avatar.svelte';

	let datos = $state<Ficha | null>(null);
	let cargando = $state(true);
	let error = $state('');
	let guardando = $state(false);
	let editando = $state(false);

	// Campos del formulario
	let alias = $state('');
	let nombre = $state('');
	let medios = $state('');
	let apellidos = $state('');
	let sexo = $state('');
	let bio = $state('');
	let foto = $state('');

	const SEXOS = [
		{ value: 'masculino', label: 'Masculino' },
		{ value: 'femenino', label: 'Femenino' },
		{ value: 'otro', label: 'Otro' }
	];

	const cargar = async (): Promise<void> => {
		cargando = true;
		error = '';
		try {
			datos = await datosApi.leer();
			alias = datos.username;
			nombre = datos.nombres.first_name;
			medios = datos.nombres.middle_names.join(', ');
			apellidos = datos.nombres.last_names.join(', ');
			sexo = datos.sexo ?? '';
			bio = datos.bio ?? '';
			foto = datos.foto_url ?? '';
		} catch {
			error = 'No se pudieron leer tus datos.';
		} finally {
			cargando = false;
		}
	};

	onMount(() => void cargar());

	const separar = (texto: string): string[] =>
		texto
			.split(',')
			.map((s) => s.trim())
			.filter(Boolean);

	/** Compara contra lo cargado: si nada cambió, no hay request. */
	const hayCambios = $derived.by(() => {
		if (!datos) return false;
		return (
			alias.trim().toLowerCase() !== datos.username ||
			(sexo || null) !== (datos.sexo ?? null) ||
			nombre.trim() !== datos.nombres.first_name ||
			separar(medios).join('|') !== datos.nombres.middle_names.join('|') ||
			separar(apellidos).join('|') !== datos.nombres.last_names.join('|') ||
			(bio.trim() || null) !== (datos.bio ?? null) ||
			(foto.trim() || null) !== (datos.foto_url ?? null)
		);
	});

	const guardar = async (): Promise<void> => {
		if (!hayCambios) {
			editando = false;
			return;
		}
		guardando = true;
		error = '';
		try {
			datos = await datosApi.guardar({
				username: alias.trim().toLowerCase(),
				sexo,
				first_name: nombre.trim(),
				middle_names: separar(medios),
				last_names: separar(apellidos),
				bio: bio.trim() || null,
				foto_url: foto.trim() || null
			});
			session.refresh();
			editando = false;
			toast.show('success', 'Datos guardados.');
		} catch {
			error = 'No se guardaron. Revisá el usuario y los nombres.';
		} finally {
			guardando = false;
		}
	};

	const nombreCompleto = $derived(
		datos ? [datos.nombres.first_name, ...datos.nombres.middle_names, ...datos.nombres.last_names].filter(Boolean).join(' ') : ''
	);
	const restantes = $derived(ACCOUNT_LIMITS.bio.max - bio.length);
</script>

<SettingsSection titulo="Mi cuenta">
	{#if cargando}
		<p class="mt-1 text-body text-ink-600">Cargando…</p>
	{:else if !datos}
		<p role="alert" class="mt-1 text-body text-danger">{error}</p>
		<div class="mt-2"><Button variant="secondary" size="sm" onclick={() => void cargar()}>Reintentar</Button></div>
	{:else if !editando}
		<div class="mt-3 flex items-center gap-3">
			<Avatar username={datos.username} fotoUrl={displayablePhotoUrl(datos.foto_url)} tamano={64} />
			<div class="min-w-0 flex-1">
				<p class="truncate font-display text-lg font-bold text-ink-900">{nombreCompleto || datos.username}</p>
				<p class="truncate text-body text-ink-600">@{datos.username}</p>
			</div>
			<Button variant="secondary" size="sm" onclick={() => (editando = true)}>Editar</Button>
		</div>

		<dl class="mt-4 divide-y divide-ink-200 border-y border-ink-200">
			<div class="flex items-baseline gap-4 py-2">
				<dt class="w-24 shrink-0 text-caption text-ink-600">Sexo</dt>
				<dd class="min-w-0 text-body text-ink-900">{SEXOS.find((s) => s.value === datos?.sexo)?.label ?? '—'}</dd>
			</div>
			<div class="flex items-baseline gap-4 py-2">
				<dt class="w-24 shrink-0 text-caption text-ink-600">Cuenta</dt>
				<dd class="min-w-0 text-body text-ink-900">{datos.tipo_cuenta === 'empresa' ? 'Empresa' : 'Persona'}</dd>
			</div>
			<div class="flex items-baseline gap-4 py-2">
				<dt class="w-24 shrink-0 text-caption text-ink-600">Correo</dt>
				<dd class="min-w-0 text-body text-ink-900 break-words">
					{datos.email}
					{#if datos.email_verificado}<span class="text-caption font-bold text-green-700"> · Verificado</span>{:else}<a class="text-caption font-bold underline" href="/verificar"> · Verificar</a>{/if}
				</dd>
			</div>
			<div class="flex items-baseline gap-4 py-2">
				<dt class="w-24 shrink-0 text-caption text-ink-600">Desde</dt>
				<dd class="min-w-0 text-body text-ink-900">{formatDate(datos.alta)}</dd>
			</div>
			<div class="flex items-baseline gap-4 py-2">
				<dt class="w-24 shrink-0 text-caption text-ink-600">Bio</dt>
				<dd class="min-w-0 text-body text-ink-900">{datos.bio || '—'}</dd>
			</div>
		</dl>
		<p class="mt-2 text-caption text-ink-600">La contraseña se cambia en <a class="font-bold underline" href="/ajustes/seguridad">Seguridad</a>.</p>
	{:else}
		<form
			onsubmit={(e) => {
				e.preventDefault();
				void guardar();
			}}
			class="mt-3 flex flex-col gap-3"
		>
			<UploadPhoto value={foto} onchange={(u) => (foto = u)} />
			<Input label="Usuario" bind:value={alias} name="username" required />
			<Input label="Nombre" bind:value={nombre} name="first_name" required />
			<Input label="Segundos nombres" bind:value={medios} name="middle_names" placeholder="Separados por coma" />
			<Input label="Apellidos" bind:value={apellidos} name="last_names" placeholder="Separados por coma" />
			<Select label="Sexo" bind:value={sexo} options={SEXOS} />
			<Textarea label="Bio" bind:value={bio} name="bio" rows={3} maxlength={ACCOUNT_LIMITS.bio.max} />
			<p class="text-caption text-ink-600">{restantes} caracteres libres</p>
			{#if error}<p role="alert" class="text-caption text-danger">{error}</p>{/if}
			<div class="flex gap-2">
				<Button variant="brand" size="sm" type="submit" loading={guardando} disabled={guardando}>Guardar</Button>
				<Button
					variant="ghost"
					size="sm"
					type="button"
					onclick={() => {
						editando = false;
						error = '';
						void cargar();
					}}>Cancelar</Button
				>
			</div>
		</form>
	{/if}
</SettingsSection>
