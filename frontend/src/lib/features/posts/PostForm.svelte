<script lang="ts">
	/**
	 * @component PostForm
	 * @description Composer único de postas (crear o editar) en una sola
	 *              pantalla: quién la ve, qué querés hacer, body con
	 *              formato y Publicar. Sin pasos, sin autores de grupo,
	 *              sin categorías visibles: el modo interno elige el slug.
	 *
	 * @prop {(posta: Posta) => void} onCreated - Callback al crear exitosamente.
	 * @prop {() => void} onCancel - Callback para cancelar y cerrar.
	 */

	import { createAction } from '$lib/core/async.svelte';
	import { postsApi, plantillasApi } from '$lib/features/posts/api';
	import { worldApi } from '$lib/features/world';
	import { session } from '$lib/stores/session.svelte';
	import { nuevaKey } from '$lib/features/posts/idempotencia';
	import {
		DEFAULT_RULE,
		RULES,
		CURRENCIES,
		MODES,
		slugByMode,
		modeBySlug,
		isSaleMode,
		parseRichText,
		docToRichText,
		toPostInput,
		validarVenta,
		validarPlantilla,
		type TemplateItem,
		type Post,
		type PostFormState,
		type PostMode,
		type ResolutionRule
	} from '$lib/domain/post';
	import {
		VISIBILIDADES,
		defaultVisibilidad,
		esVisibilidad,
		validarVisibilidad,
		type VisibilidadPosta
	} from '$lib/features/posts/visibility';
	import { http, esApiError } from '$lib/core/http';
	import { toast } from '$lib/stores/toast.svelte';
	import { validateDoc } from '$lib/utils/validation';
	import { imageUrls } from '$lib/domain/doc';
	import { subirMedio, displayablePhotoUrl, MAX_FOTOS } from '$lib/features/media';
	import { caida } from '$lib/voz/messages';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import Textarea from '$lib/design-system/primitives/Textarea.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import { onMount } from 'svelte';
	import { guardarBorrador, leerBorrador, limpiarBorrador } from '$lib/features/posts/borrador';

	type Props = {
		/** Callback al crear la posta exitosamente. */
		onCreated: (post: Post) => void;
		/** Callback para cancelar y cerrar el formulario. */
		onCancel: () => void;
		/** 'crear' publica, 'editar' hace PATCH (requiere `initial.id`). */
		mode?: 'crear' | 'editar';
		/** Posta a editar (solo en mode editar; precarga el formulario). */
		initial?: Post | null;
		/** Callback al guardar cambios en mode editar. */
		onEdited?: (post: Post) => void;
		/** Vista previa viva (compat: se emite ante cada cambio). */
		onChange?: (vista: Post) => void;
		/** Aviso de validación fallida. */
		onInvalid?: (mensaje: string) => void;
		/** Clave de borrador local (solo alta); sin clave no se persiste nada. */
		borradorKey?: string | null;
		/** Avisa si hay cambios sin guardar (para confirmar al salir). */
		onModified?: (sucio: boolean) => void;
		/** Último guardado del borrador (para "Borrador guardado hace…"). */
		onSaved?: (en: number) => void;
		/** Grupo destinatario inicial (al publicar desde un grupo). */
		grupoInicial?: string | null;
	};

	let { onCreated, onCancel, mode = 'crear', initial = null, onEdited, onChange, onInvalid, borradorKey = null, onModified, onSaved, grupoInicial = null }: Props = $props();

	let visibilidad: VisibilidadPosta = $state('publica');
	let modo: PostMode = $state('avisar');
	let body = $state('');
	let fotos: string[] = $state([]);
	let excluidos: string[] = $state([]);
	let groupSlug = $state('');
	let precio = $state('');
	let currency = $state('');
	let showPrice = $state(false);
	let flexPrecio = $state(false);
	let regla: ResolutionRule = $state(DEFAULT_RULE);
	let subiendo = $state(0);
	let errorMsg: string | null = $state(null);
	let showOptions = $state(false);
	type Friend = Awaited<ReturnType<typeof worldApi.seguidosDe>>[number];
	let friends: Friend[] = $state([]);
	let loadingFriends = $state(false);
	let form: HTMLFormElement | null = $state(null);
	let groups: { slug: string; nombre: string; foto: string | null }[] = $state([]);
	let loadingGroups = $state(false);

	const categorySlug = (): string => slugByMode(modo);
	const esVenta = (): boolean => isSaleMode(modo);

	// Propósito: el área escribe body con marcas; el doc se arma al publicar.
	const removePhoto = (url: string) => {
		fotos = fotos.filter((f) => f !== url);
	}

	// Propósito: foto directo del dispositivo (sin pasar por URL).
	const agregarFotos = async (archivos: File[]) => {
		for (const archivo of archivos.slice(0, MAX_FOTOS - fotos.length)) {
			if (!/^image\/(jpeg|png|webp)$/.test(archivo.type)) {
				falla('Elegí imágenes JPEG, PNG o WebP');
				continue;
			}
			if (archivo.size > 5 * 1024 * 1024) {
				falla('Una imagen supera los 5 MB');
				continue;
			}
			subiendo += 1;
			const m = await subirMedio(archivo).catch((err) => {
				toast.show('error', esApiError(err) ? err.message : caida('subir'));
				return null;
			});
			subiendo -= 1;
			if (!m) continue;
			fotos = [...fotos, m.url];
		}
	}

	// Propósito: la barra aplica la marca al body, nunca abre un bloque.
	const areaEl = (): HTMLTextAreaElement | null => form?.querySelector('textarea') ?? null;
	const envolver = (antes: string, despues: string) => {
		const el = areaEl();
		if (!el) return;
		const ini = el.selectionStart ?? body.length;
		const fin = el.selectionEnd ?? body.length;
		const medio = body.slice(ini, fin) || 'texto';
		body = body.slice(0, ini) + antes + medio + despues + body.slice(fin);
		requestAnimationFrame(() => {
			el.focus();
			el.setSelectionRange(ini + antes.length, ini + antes.length + medio.length);
		});
	}
	const prefijar = (marca: string) => {
		const el = areaEl();
		if (!el) return;
		const pos = el.selectionStart ?? body.length;
		const iniLinea = body.lastIndexOf('\n', pos - 1) + 1;
		const rest = body.slice(iniLinea);
		if (rest.startsWith(marca)) body = body.slice(0, iniLinea) + rest.slice(marca.length);
		else body = body.slice(0, iniLinea) + marca + rest;
		requestAnimationFrame(() => el.focus());
	}

	// Propósito: al pedir Amigos por primera vez trae los seguidos para excluir.
	const ensureFriends = () => {
		if (friends.length > 0 || loadingFriends) return;
		const yo = session.getUsername();
		if (!yo) return;
		loadingFriends = true;
		worldApi
			.seguidosDe(yo, 50, 0)
			.then((r) => {
				friends = r;
			})
			.catch(() => {})
			.finally(() => {
				loadingFriends = false;
			});
	}

	// Propósito: al pedir Grupal por primera vez trae mis groups destino.
	const ensureGroups = () => {
		if (groups.length > 0 || loadingGroups) return;
		loadingGroups = true;
		worldApi
			.misGrupos()
			.then((r) => {
				groups = r;
			})
			.catch(() => {})
			.finally(() => {
				loadingGroups = false;
			});
	}

	const elegirVisibilidad = (v: VisibilidadPosta) => {
		visibilidad = v;
		if (v === 'personalizada') ensureFriends();
		if (v === 'grupo') ensureGroups();
	}

	const alternarExcluido = (username: string) => {
		if (excluidos.includes(username)) excluidos = excluidos.filter((u) => u !== username);
		else if (excluidos.length < 50) excluidos = [...excluidos, username];
	}

	const elegirModo = (value: PostMode) => {
		modo = value;
		void cargarPlantilla(categorySlug());
	}

	// Propósito: el botón "Guardar borrador" externo fuerza el guardado.
	const guardarYa = () => {
		if (mode !== 'crear' || !borradorKey) return;
		const snap = guardarBorrador(borradorKey, {
			categoria: categorySlug(),
			body,
			fotos,
			visibilidad,
			groupSlug,
			ocultos: excluidos
		});
		onSaved?.(snap.guardadoEn);
	}

	onMount(() => {
		if (mode === 'editar' && initial) precargar(initial);
		else if (grupoInicial) {
			visibilidad = 'grupo';
			groupSlug = grupoInicial;
			ensureGroups();
		} else if (mode === 'crear' && borradorKey) {
			const b = leerBorrador(borradorKey);
			if (b && (b.body.trim() || b.fotos.length > 0)) {
				modo = modeBySlug(b.categoria);
				body = b.body;
				fotos = [...b.fotos];
				if (esVisibilidad(b.visibilidad)) visibilidad = b.visibilidad;
				groupSlug = b.groupSlug;
				excluidos = [...b.ocultos];
			}
		}
		window.addEventListener('posta-guardar-borrador', guardarYa);
		if (mode === 'crear' && !grupoInicial) {
			http
				.get<{ visibilidad_default?: unknown }>('/me/ajustes')
				.then((a) => {
					if (visibilidad === 'publica') visibilidad = defaultVisibilidad(a);
				})
				.catch(() => {});
		}
		void cargarPlantilla(categorySlug());
		return () => window.removeEventListener('posta-guardar-borrador', guardarYa);
	});

	// Propósito: precarga el composer con la posta a editar.
	const precargar = (p: Post) => {
		modo = modeBySlug(p.categoria);
		body = docToRichText(p.doc ?? []);
		fotos = imageUrls(p.doc ?? []);
		const v = (p.visibilidad as VisibilidadPosta) ?? 'publica';
		visibilidad = esVisibilidad(v) ? v : 'publica';
		groupSlug = p.grupo_slug ?? '';
		excluidos = [...(p.ocultos ?? [])];
		regla = p.regla_resolucion;
		flexPrecio = p.flex_price ?? false;
		precio = '';
		currency = '';
		for (const it of p.items ?? []) {
			const d = it.data as Record<string, unknown>;
			if (d['key'] === 'precio' && typeof d['value'] === 'string') precio = d['value'];
			if (d['key'] === 'currency' && typeof d['value'] === 'string') currency = d['value'];
		}
		if (esVenta() && (precio || currency)) showPrice = true;
		void cargarPlantilla(p.categoria);
	}

	// Propósito: autosave silencioso + vista viva para compatibilidad.
	let primerCambio = $state(true);
	$effect(() => {
		const sucio = body.trim() !== '' || fotos.length > 0 || groupSlug.trim() !== '';
		onModified?.(sucio);
		if (!onChange && !borradorKey) return;
		const doc = parseRichText(body, fotos);
		const view: Post = {
			id: initial?.id ?? 'preview',
			author_id: initial?.author_id ?? '',
			author_username: initial?.author_username ?? 'vos',
			categoria: categorySlug(),
			doc,
			tag: null,
			regla_resolucion: regla,
			resolved: false,
			created_at: initial?.created_at ?? new Date().toISOString(),
			updated_at: initial?.updated_at ?? new Date().toISOString(),
			editada: false,
			expires_at: null,
			items: [],
			estilo: { borde: 'recto', intensidad: 1, textura: 'papel', fuente: 'texto', tinta: 'auto' },
			visibilidad,
			precio: precio.trim() || null
		};
		if (primerCambio) {
			primerCambio = false;
		} else if (borradorKey && mode === 'crear' && sucio) {
			const snap = guardarBorrador(borradorKey, {
				categoria: categorySlug(),
				body,
				fotos,
				visibilidad,
				groupSlug,
				ocultos: excluidos
			});
			onSaved?.(snap.guardadoEn);
		}
		onChange?.(view);
	});

	// Propósito: trae la plantilla al elegir modo (solo la venta la exige).
	const templates: Record<string, TemplateItem[]> = {};
	const cargarPlantilla = async (slug: string): Promise<void> => {
		const hit = templates[slug];
		if (hit) {
			esquema = hit;
			return;
		}
		esquema = [];
		try {
			const pl = await plantillasApi.byCategory(slug);
			if (categorySlug() !== slug) return;
			templates[slug] = pl.esquema ?? [];
			esquema = templates[slug] ?? [];
		} catch {
			if (categorySlug() === slug) esquema = [];
		}
	}
	let esquema: TemplateItem[] = $state([]);

	const publishAction = createAction(
		async (state: PostFormState, key: string) => {
			if (mode === 'editar' && initial) return postsApi.editar(initial.id, toPostInput(state, esquema) as unknown as Record<string, unknown>);
			return postsApi.crear(toPostInput(state, esquema), key);
		},
		{
			fallback: 'Error inesperado al publicar',
			onDone: (post) => {
				keyIntento = null;
				errorMsg = null;
				if (mode === 'editar') {
					toast.show('success', '¡Cambios guardados!');
					onEdited?.(post);
				} else {
					toast.show('success', '¡Posta publicada!');
					if (borradorKey) limpiarBorrador(borradorKey);
					onCreated(post);
				}
			}
		}
	);
	let keyIntento: string | null = $state(null);

	const falla = (mensaje: string) => {
		errorMsg = mensaje;
		toast.show('error', mensaje);
		onInvalid?.(mensaje);
	}

	const listo = (): boolean => body.trim() !== '' || fotos.length > 0;

	const publish = (event: SubmitEvent) => {
		event.preventDefault();
		errorMsg = null;
		const doc = parseRichText(body, fotos);
		const invalido = validateDoc(doc);
		if (invalido) {
			falla('Contá algo o agregá una foto');
			return;
		}
		const status: PostFormState = {
			categoria: categorySlug(),
			doc,
			etiqueta: '',
			regla,
			grupo_slug: visibilidad === 'grupo' ? groupSlug.trim() : '',
			ocultos: visibilidad === 'personalizada' ? excluidos : [],
			visibilidad,
			flexPrecio,
			extras: {
				precio: precio.trim(),
				currency: currency.trim(),
				foto: fotos[0] ?? ''
			},
			estilo: { borde: 'recto', intensidad: 1, textura: 'papel', fuente: 'texto', tinta: 'auto' }
		};
		const faltaPlantilla = validarPlantilla(status, esquema);
		if (faltaPlantilla) {
			falla(faltaPlantilla);
			return;
		}
		const faltaVenta = validarVenta(status);
		if (faltaVenta) {
			falla(faltaVenta);
			return;
		}
		const faltaVisibilidad = validarVisibilidad(visibilidad, groupSlug, excluidos.length);
		if (faltaVisibilidad) {
			falla(faltaVisibilidad);
			return;
		}
		publishAction.run(status, (keyIntento ??= nuevaKey()));
	}
</script>

<form id="posta-form" bind:this={form} onsubmit={publish} class="space-y-5">
	<!-- 1 · Quién la ve: arriba, 4 con icono -->
	<fieldset>
		<legend class="type-kicker mb-2">Quién la ve</legend>
		<div class="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Quién la ve">
			{#each VISIBILIDADES as o}
				<button
					type="button"
					role="radio"
					aria-checked={visibilidad === o.value}
					aria-label={o.label}
					title={o.label}
					onclick={() => elegirVisibilidad(o.value)}
					class="flex min-h-[48px] flex-col items-center justify-center gap-1 border px-2 py-2 {visibilidad === o.value
						? 'border-ink-900 bg-ink-900 text-paper'
						: 'border-ink-300 bg-paper text-ink-900'}"
				>
					<Icon name={o.icon as 'Earth'} tamano={20} decorativo />
					<span class="text-caption font-semibold">{o.label}</span>
				</button>
			{/each}
		</div>
		{#if visibilidad === 'grupo'}
			<div class="mt-2 border border-ink-300" role="radiogroup" aria-label="A qué grupo">
				{#if loadingGroups}
					<p class="px-3 py-2 text-body text-ink-600">Buscando tus groups…</p>
				{:else if groups.length === 0}
					<p class="px-3 py-2 text-body text-ink-600">No estás en ningún grupo todavía.</p>
				{:else}
					<ul class="divide-y divide-ink-200">
						{#each groups as g (g.slug)}
							<li>
								<button
									type="button"
									role="radio"
									aria-checked={groupSlug === g.slug}
									onclick={() => (groupSlug = g.slug)}
									class="flex w-full items-center gap-3 px-3 py-2 text-left {groupSlug === g.slug ? 'bg-ink-100' : ''}"
								>
									{#if g.foto}
										<img src={g.foto} alt="" class="h-10 w-10 object-cover" />
									{:else}
										<span class="flex h-10 w-10 items-center justify-center bg-ink-200">
											<Icon name="Users" tamano={20} decorativo />
										</span>
									{/if}
									<span class="text-body font-semibold text-ink-900">{g.nombre}</span>
									{#if groupSlug === g.slug}
										<span class="ml-auto"><Icon name="Check" tamano={20} decorativo /></span>
									{/if}
								</button>
							</li>
						{/each}
					</ul>
				{/if}
			</div>
		{/if}
		{#if visibilidad === 'personalizada'}
			<div class="mt-2 border border-ink-300 px-3 py-2">
				<p class="text-body text-ink-600">Tus friends la ven, menos quienes marques.</p>
				{#if loadingFriends}
					<p class="mt-2 text-body text-ink-600">Buscando…</p>
				{:else if friends.length === 0}
					<p class="mt-2 text-body text-ink-600">Todavía no seguís a nadie.</p>
				{:else}
					<ul class="mt-2 flex flex-wrap gap-2" aria-label="A quién no se la mostrás">
						{#each friends as a (a.username)}
							<li>
								<button
									type="button"
									aria-label={a.username}
									aria-pressed={excluidos.includes(a.username)}
									title={excluidos.includes(a.username) ? 'La ve' : 'No la ve'}
									onclick={() => alternarExcluido(a.username)}
									class="relative block h-12 w-12 overflow-hidden border-2 {excluidos.includes(a.username) ? 'border-red-600 opacity-60' : 'border-ink-300'}"
								>
									{#if a.foto_url}
										<img src={a.foto_url} alt="" class="h-full w-full object-cover" />
									{:else}
										<span class="flex h-full w-full items-center justify-center bg-ink-200">
											<Icon name="User" tamano={20} decorativo />
										</span>
									{/if}
									{#if excluidos.includes(a.username)}
										<span class="absolute inset-0 flex items-center justify-center bg-red-600/30">
											<Icon name="X" tamano={20} decorativo />
										</span>
									{/if}
								</button>
							</li>
						{/each}
					</ul>
					{#if excluidos.length > 0}
						<p class="mt-2 text-body font-semibold text-ink-900">{excluidos.length} no la {excluidos.length === 1 ? 've' : 'ven'}</p>
					{/if}
				{/if}
			</div>
		{/if}
	</fieldset>

	<!-- 2 · Qué querés hacer: 4 con icono -->
	<fieldset>
		<legend class="type-kicker mb-2">Qué querés hacer</legend>
		<div class="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Qué querés hacer">
			{#each MODES as m}
				<button
					type="button"
					role="radio"
					aria-checked={modo === m.value}
					onclick={() => elegirModo(m.value)}
					class="flex min-h-[48px] items-center justify-center gap-2 border px-3 text-body font-semibold {modo === m.value
						? 'border-ink-900 bg-ink-900 text-paper'
						: 'border-ink-300 bg-paper text-ink-900'}"
				>
					<Icon name={m.icon as 'Banknote'} tamano={20} decorativo />
					{m.label}
				</button>
			{/each}
		</div>
	</fieldset>

	<!-- 3 · Texto con su barra pegada -->
	<div>
		<div class="border border-ink-300">
			<Textarea label="Contá qué pasa" bind:value={body} rows={6} autoajustable />
			<div class="flex items-center gap-1 border-t border-ink-200 px-2 py-1" role="toolbar" aria-label="Formato">
				<button type="button" title="Negrita" aria-label="Negrita" onclick={() => envolver('**', '**')} class="flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-900">
					<Icon name="Bold" tamano={20} decorativo />
				</button>
				<button type="button" title="Cursiva" aria-label="Cursiva" onclick={() => envolver('_', '_')} class="flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-900">
					<Icon name="Italic" tamano={20} decorativo />
				</button>
				<button type="button" title="Título" aria-label="Título" onclick={() => prefijar('# ')} class="flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-900">
					<Icon name="Heading1" tamano={20} decorativo />
				</button>
				<button type="button" title="Subtítulo" aria-label="Subtítulo" onclick={() => prefijar('## ')} class="flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-900">
					<Icon name="Heading2" tamano={20} decorativo />
				</button>
				<button type="button" title="Lista" aria-label="Lista" onclick={() => prefijar('- ')} class="flex min-h-[44px] min-w-[44px] items-center justify-center text-ink-900">
					<Icon name="List" tamano={20} decorativo />
				</button>
				{#if fotos.length < MAX_FOTOS}
					<label class="flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center text-ink-900" title="Foto" aria-label="Foto">
						<Icon name="Image" tamano={20} decorativo />
						<input
							type="file"
							accept="image/jpeg,image/png,image/webp"
							multiple
							capture="environment"
							class="sr-only"
							disabled={subiendo > 0}
							onchange={(e) => void agregarFotos([...((e.currentTarget as HTMLInputElement | null)?.files ?? [])])}
						/>
					</label>
				{/if}
				{#if esVenta()}
					<button
						type="button"
						title="Precio"
						aria-label="Precio"
						aria-expanded={showPrice}
						onclick={() => (showPrice = !showPrice)}
						class="flex min-h-[44px] min-w-[44px] items-center justify-center {showPrice ? 'text-paper bg-ink-900' : 'text-ink-900'}"
					>
						<Icon name="Banknote" tamano={20} decorativo />
					</button>
				{/if}
				{#if subiendo > 0}
					<span class="ml-auto px-2 text-body text-ink-600">Subiendo…</span>
				{/if}
			</div>
		</div>
		{#if fotos.length > 0}
			<ul class="mt-2 flex flex-wrap gap-2" aria-label="Fotos agregadas">
				{#each fotos as url, i (url)}
					<li class="relative">
						<img src={displayablePhotoUrl(url)} alt={`Foto ${i + 1}`} class="h-20 w-20 border border-ink-300 object-cover" crossorigin="anonymous" />
						<button
							type="button"
							aria-label={`Quitar foto ${i + 1}`}
							onclick={() => removePhoto(url)}
							class="absolute right-0 top-0 flex min-h-[44px] min-w-[44px] items-center justify-center bg-ink-900/70 text-paper"
						>
							<Icon name="X" tamano={16} decorativo />
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</div>

	<!-- 4 · Precio: solo Vender -->
	{#if esVenta() && showPrice}
		<div class="grid grid-cols-2 gap-2">
			<Input
				label="Precio"
				bind:value={precio}
				inputmode="decimal"
				placeholder="Ej.: 15000"
			/>
			<Select
				label="Moneda"
				bind:value={currency}
				onchange={(e) => {
					currency = (e.currentTarget as HTMLSelectElement | null)?.value ?? '';
				}}
				options={CURRENCIES.map((m) => ({ value: m, label: m }))}
				placeholder="Elegí"
			/>
		</div>
		<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-900">
			<input type="checkbox" bind:checked={flexPrecio} class="h-5 w-5 accent-ink-900" />
			Precio charlable
		</label>
	{/if}

	<!-- 5 · Opciones: solo cómo se resuelve -->
	<div class="border-t border-ink-200 pt-2">
		<button
			type="button"
			onclick={() => (showOptions = !showOptions)}
			aria-expanded={showOptions}
			class="inline-flex min-h-[44px] items-center gap-1 text-body font-semibold text-ink-600"
		>
			<Icon name={showOptions ? 'ChevronUp' : 'ChevronDown'} tamano={16} decorativo />
			Opciones
		</button>
		{#if showOptions}
			<div class="mt-2">
				<Select
					label="Cómo se resuelve"
					bind:value={regla}
					options={RULES.map((r) => ({ value: r.value, label: r.label }))}
				/>
			</div>
		{/if}
	</div>

	<!-- 6 · Publicar: un solo botón -->
	{#if errorMsg}
		<p class="border border-red-300 bg-red-50 px-3 py-2 text-body font-semibold text-red-700" role="alert">{errorMsg}</p>
	{/if}
	<div class="flex justify-end gap-2 border-t border-ink-200 pt-4">
		<Button variant="ghost" onclick={onCancel} disabled={publishAction.getPending()}>Cancelar</Button>
		<Button
			variant="brand"
			type="submit"
			loading={publishAction.getPending()}
			disabled={!listo()}
			title={!listo() ? 'Escribí algo o agregá una foto' : mode === 'editar' ? 'Guardar cambios' : 'Publicar la posta'}
		>
			{publishAction.getPending() ? (mode === 'editar' ? 'Guardando…' : 'Publicando…') : mode === 'editar' ? 'Guardar cambios' : 'Publicar'}
		</Button>
	</div>
</form>
