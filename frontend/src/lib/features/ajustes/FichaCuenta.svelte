<script lang="ts">
	/**
	 * @component FichaCuenta
	 * @description Mis datos en /ajustes: se ven todos (menos la contraseña) y se
	 * editan en el mismo lugar. Un solo botón guarda la identidad.
	 */
	import { onMount } from 'svelte';
	import { datosApi, type FichaCuenta } from '$lib/features/cuenta';
	import { toast } from '$lib/stores.svelte';
	import { formatDate } from '$lib/utils';
	import { session } from '$lib/stores.svelte';
	import SettingsSection from '$lib/diseno/primitives/SettingsSection.svelte';
	import Button from '$lib/diseno/primitives/Button.svelte';
	import Input from '$lib/diseno/primitives/Input.svelte';
	import Select from '$lib/diseno/primitives/Select.svelte';
	import Textarea from '$lib/diseno/primitives/Textarea.svelte';

	let datos = $state<FichaCuenta | null>(null);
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

	const guardar = async (): Promise<void> => {
		guardando = true;
		error = '';
		try {
			const parche: Parameters<typeof datosApi.guardar>[0] = {
				first_name: nombre.trim(),
				middle_names: separar(medios),
				last_names: separar(apellidos),
				bio: bio.trim() || null
			};
			if (alias.trim() && alias.trim().toLowerCase() !== datos?.username) parche.username = alias.trim().toLowerCase();
			if (sexo && sexo !== datos?.sexo) parche.sexo = sexo;
			datos = await datosApi.guardar(parche);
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
	const alta = $derived(datos ? formatDate(datos.alta) : '');
</script>

<SettingsSection titulo="Mi cuenta">
	{#if cargando}
		<p class="mt-1 text-body text-ink-600">Cargando…</p>
	{:else if !datos}
		<p role="alert" class="mt-1 text-body text-danger">{error}</p>
		<div class="mt-2"><Button variant="secondary" size="sm" onclick={() => void cargar()}>Reintentar</Button></div>
	{:else if !editando}
		<dl class="mt-2 grid grid-cols-[minmax(6rem,auto)_1fr] items-baseline gap-x-4 gap-y-2 text-body">
			<dt class="text-ink-600">Usuario</dt>
			<dd class="font-bold text-ink-900">@{datos.username}</dd>
			<dt class="text-ink-600">Nombre</dt>
			<dd class="text-ink-900">{nombreCompleto || '—'}</dd>
			<dt class="text-ink-600">Sexo</dt>
			<dd class="text-ink-900">{SEXOS.find((s) => s.value === datos?.sexo)?.label ?? '—'}</dd>
			<dt class="text-ink-600">Cuenta</dt>
			<dd class="text-ink-900">{datos.tipo_cuenta === 'empresa' ? 'Empresa' : 'Persona'}</dd>
			<dt class="text-ink-600">Email</dt>
			<dd class="text-ink-900 break-all">
				{datos.email}
				{#if datos.email_verificado}<span class="text-caption font-bold text-green-700"> · Verificado</span>{:else}<a class="text-caption font-bold underline" href="/verificar"> · Verificar</a>{/if}
			</dd>
			<dt class="text-ink-600">Alta</dt>
			<dd class="text-ink-900">{alta}</dd>
			<dt class="text-ink-600">Bio</dt>
			<dd class="text-ink-900">{datos.bio || '—'}</dd>
		</dl>
		<div class="mt-3"><Button variant="secondary" size="sm" onclick={() => (editando = true)}>Editar mis datos</Button></div>
	{:else}
		<form
			onsubmit={(e) => {
				e.preventDefault();
				void guardar();
			}}
			class="mt-2 flex max-w-70 flex-col gap-3"
		>
			<Input label="Usuario" bind:value={alias} name="username" required inputmode="text" />
			<Input label="Nombre" bind:value={nombre} name="first_name" required />
			<Input label="Segundos nombres" bind:value={medios} name="middle_names" placeholder="Separados por coma" />
			<Input label="Apellidos" bind:value={apellidos} name="last_names" placeholder="Separados por coma" />
			<Select label="Sexo" bind:value={sexo} options={SEXOS} />
			<Textarea label="Bio" bind:value={bio} name="bio" rows={3} />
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
					}}>Cancelar</Button
				>
			</div>
		</form>
	{/if}
</SettingsSection>
