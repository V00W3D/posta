<script lang="ts">
	/**
	 * @component PostForm
	 * @description Composer único de postas (crear o editar): intención,
	 *              texto, fotos y Publicar en una sola pantalla. Sin pasos,
	 *              sin preview lateral: lo que escribís es lo que sale.
	 *              Los bloques avanzados viven en "Más bloques" y las
	 *              opciones (grupo, visibilidad, regla) en "Opciones".
	 *
	 * @prop {(posta: Posta) => void} onCreated - Callback al crear exitosamente.
	 * @prop {() => void} onCancel - Callback para cancelar y cerrar.
	 */

	import { createAction } from '$lib/core/async.svelte';
	import { postsApi, plantillasApi } from '$lib/features/posts/api';
	import { nuevaKey } from '$lib/features/posts/idempotencia';
	import {
		DEFAULT_RULE,
		RULES,
		STYLE_DEFAULT,
		PROPIEDADES,
		SLUG_BY_PROPERTY,
		PROPERTY_BY_SLUG,
		CURRENCIES,
		toPostInput,
		validarVenta,
		validarPlantilla,
		type TemplateItem,
		type Post,
		type PostFormState,
		type ResolutionRule
	} from '$lib/domain/post';
	import { defaultVisibilidad, validarVisibilidad, visibilityOptions, type VisibilidadPosta } from '$lib/features/posts/visibility';
	import { categorias } from '$lib/stores/categories.svelte';
	import { http, esApiError } from '$lib/core/http';
	import { toast } from '$lib/stores/toast.svelte';
	import { validateDoc } from '$lib/utils/validation';
	import type { DocBlock } from '$lib/domain/doc';
	import { extractText, imageUrls } from '$lib/domain/doc';
	import { subirMedio, displayablePhotoUrl, MAX_FOTOS } from '$lib/features/media';
	import { caida } from '$lib/voz/messages';
	import Button from '$lib/design-system/primitives/Button.svelte';
	import Input from '$lib/design-system/primitives/Input.svelte';
	import Select from '$lib/design-system/primitives/Select.svelte';
	import Textarea from '$lib/design-system/primitives/Textarea.svelte';
	import Icon from '$lib/design-system/primitives/Icon.svelte';
	import DocEditor from '$lib/features/posts/DocEditor.svelte';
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
		/** Grupo fijo (UI-15): publica en su nombre sin preguntar. */
		groupFixed?: string | null;
	};

	let { onCreated, onCancel, mode = 'crear', initial = null, onEdited, onChange, onInvalid, borradorKey = null, onModified, onSaved, groupFixed = null }: Props = $props();

	/** Las 4 intenciones: una toca y listo (propiedad + categoría + plantilla). */
	// Fuente única de propiedades (PROP-01); la etiqueta local es verbo de acción.
	const INTENT_LABELS = new Map<string, string>([
		['aviso', 'Avisar'],
		['mercado', 'Vender'],
		['ayuda', 'Pedir ayuda'],
		['dialogo', 'Conversar']
	]);

	let properties: string[] = $state(['aviso']);
	let category = $state(SLUG_BY_PROPERTY['aviso'] ?? 'alerta_reporte');
	let doc: DocBlock[] = $state([]);
	let regla: ResolutionRule = $state(DEFAULT_RULE);
	let groupSlug = $state('');
	let visibilidad: VisibilidadPosta = $state('publica');
	let flexPrecio = $state(false);
	let esquema: TemplateItem[] = $state([]);
	let extras: Record<string, string> = $state({});
	let subiendo = $state(0);
	let errorMsg: string | null = $state(null);
	let masBloques = $state(false);
	let showOptions = $state(false);

	// Propósito: el textarea principal edita el primer bloque de texto;
	// si no hay, escribir crea uno al principio (después del título).
	const mainText = (): string => {
		const b = doc.find((x) => x.type === 'text');
		return b && b.type === 'text' ? b.data.spans.map((s) => s.text).join('') : '';
	}
	const setMainText = (v: string) => {
		const i = doc.findIndex((x) => x.type === 'text');
		if (i >= 0) {
			const b = doc[i]!;
			if (b.type === 'text') {
				const primero = b.data.spans[0] ?? { text: '' };
				b.data.spans = [{ ...primero, text: v }];
			}
		} else {
			const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `b${Date.now().toString(36)}`;
			doc = [{ id, type: 'text', data: { spans: [{ text: v }] } } as DocBlock, ...doc];
			return;
		}
		doc = [...doc];
	}

	const fotos = (): string[] => imageUrls(doc);
	const removePhoto = (url: string) => {
		const i = doc.findIndex((b) => b.type === 'image' && b.data.url === url);
		if (i >= 0) doc = doc.filter((_, n) => n !== i);
		if ((extras.foto ?? '').trim() === url) extras.foto = '';
	}

	// Propósito: foto directo del dispositivo al doc (sin pasar por URL).
	// La primera foto de una venta también alimenta el renglón foto.
	const agregarFotos = async (archivos: File[]) => {
		for (const archivo of archivos.slice(0, MAX_FOTOS - fotos().length)) {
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
			const id = typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `b${Date.now().toString(36)}`;
			doc = [...doc, { id, type: 'image', data: { url: m.url } } as DocBlock];
			if (category === 'venta_oferta' && !(extras.foto ?? '').trim()) extras.foto = m.url;
		}
	}

	const chooseIntent = (value: string) => {
		properties = [value];
		category = SLUG_BY_PROPERTY[value] ?? 'alerta_reporte';
		void cargarPlantilla(category);
	}

	// Propósito: el botón "Guardar borrador" externo fuerza el guardado
	// aunque no haya cambios desde el último autosave.
	const guardarYa = () => {
		if (mode !== 'crear' || !borradorKey) return;
		const snap = guardarBorrador(borradorKey, {
			categoria: category,
			propiedades: properties,
			doc,
			etiqueta: '',
			groupSlug
		});
		onSaved?.(snap.guardadoEn);
	}

	onMount(() => {
		if (mode === 'editar' && initial) precargar(initial);
		else if (groupFixed && !groupSlug) groupSlug = groupFixed;
		else if (mode === 'crear' && borradorKey) {
			const b = leerBorrador(borradorKey);
			if (b && (extractText(b.doc).trim() || imageUrls(b.doc).length > 0)) {
				properties = b.propiedades?.length ? [...b.propiedades] : properties;
				category = SLUG_BY_PROPERTY[properties[0]!] ?? category;
				doc = [...b.doc];
				groupSlug = b.groupSlug;
			}
		}
		window.addEventListener('posta-guardar-borrador', guardarYa);
		if (mode === 'crear') {
			http
				.get<{ visibilidad_default?: unknown }>('/me/ajustes')
				.then((a) => {
					if (visibilidad === 'publica') visibilidad = defaultVisibilidad(a);
				})
				.catch(() => {});
		}
		void categorias.load().then(() => void cargarPlantilla(category));
		return () => window.removeEventListener('posta-guardar-borrador', guardarYa);
	});

	// Propósito: precarga el composer con la posta a editar.
	const precargar = (p: Post) => {
		properties = p.propiedades?.length ? [...p.propiedades] : [PROPERTY_BY_SLUG[p.categoria] ?? 'aviso'];
		category = p.categoria;
		doc = [...(p.doc ?? [])];
		regla = p.regla_resolucion;
		groupSlug = p.grupo_slug ?? '';
		visibilidad = (p.visibilidad as VisibilidadPosta) ?? 'publica';
		flexPrecio = p.flex_price ?? false;
		const ex: Record<string, string> = {};
		for (const it of p.items ?? []) {
			const d = it.data as Record<string, unknown>;
			if (typeof d['key'] === 'string' && typeof d['value'] === 'string') ex[d['key']] = d['value'];
			if (typeof d['key'] === 'string' && typeof d['url'] === 'string') ex[d['key']] = d['url'];
		}
		extras = ex;
		void cargarPlantilla(category);
	}

	// Propósito: autosave silencioso + vista viva para compatibilidad.
	let primerCambio = $state(true);
	$effect(() => {
		const sucio = extractText(doc).trim() !== '' || imageUrls(doc).length > 0 || groupSlug.trim() !== '';
		onModified?.(sucio);
		if (!onChange && !borradorKey) return;
		const view: Post = {
			id: initial?.id ?? 'preview',
			author_id: initial?.author_id ?? '',
			author_username: initial?.author_username ?? 'vos',
			categoria: category,
			propiedades: properties,
			doc,
			tag: null,
			regla_resolucion: regla,
			resolved: false,
			created_at: initial?.created_at ?? new Date().toISOString(),
			updated_at: initial?.updated_at ?? new Date().toISOString(),
			editada: false,
			expires_at: null,
			items: [],
			estilo: { ...STYLE_DEFAULT },
			visibilidad,
			precio: (extras.precio ?? '').trim() || null
		};
		if (primerCambio) {
			primerCambio = false;
		} else if (borradorKey && mode === 'crear' && sucio) {
			const snap = guardarBorrador(borradorKey, {
				categoria: category,
				propiedades: properties,
				doc,
				etiqueta: '',
				groupSlug
			});
			onSaved?.(snap.guardadoEn);
		}
		onChange?.(view);
	});

	// Propósito: trae la plantilla al elegir intención (solo venta la exige).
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
			if (category !== slug) return;
			templates[slug] = pl.esquema ?? [];
			esquema = templates[slug] ?? [];
		} catch {
			if (category === slug) esquema = [];
		}
	}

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

	const listo = (): boolean =>
		extractText(doc).trim() !== '' || imageUrls(doc).length > 0;

	const publish = (event: SubmitEvent) => {
		event.preventDefault();
		errorMsg = null;
		if (properties.length === 0) {
			falla('Elegí qué querés hacer');
			return;
		}
		const invalido = validateDoc(doc);
		if (invalido) {
			falla('Contá algo o agregá una foto');
			return;
		}
		const status: PostFormState = {
			categoria: category,
			propiedades: properties,
			doc,
			etiqueta: '',
			regla,
			grupo_slug: groupSlug.trim(),
			visibilidad,
			flexPrecio,
			extras,
			estilo: { ...STYLE_DEFAULT }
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
		const faltaVisibilidad = validarVisibilidad(visibilidad, groupSlug);
		if (faltaVisibilidad) {
			falla(faltaVisibilidad);
			return;
		}
		publishAction.run(status, (keyIntento ??= nuevaKey()));
	}
</script>

<form id="posta-form" onsubmit={publish} class="space-y-5">
	<!-- 1 · Intención: una toca y listo -->
	<fieldset>
		<legend class="type-kicker mb-2">Qué querés hacer</legend>
		<div class="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Qué querés hacer">
			{#each PROPIEDADES as it}
				<button
					type="button"
					role="radio"
					aria-checked={properties[0] === it.value}
					onclick={() => chooseIntent(it.value)}
					class="min-h-[48px] border px-3 text-body font-semibold {properties[0] === it.value
						? 'border-ink-900 bg-ink-900 text-paper'
						: 'border-ink-300 bg-paper text-ink-900'}"
				>
					{INTENT_LABELS.get(it.value) ?? it.label}
				</button>
			{/each}
		</div>
	</fieldset>

	<!-- 2 · Contenido: texto grande + fotos directas -->
	<div>
		<Textarea
			label="Contalo como se lo contarías a un vecino"
			value={mainText()}
			rows={5}
			oninput={(e) => setMainText((e.currentTarget as HTMLTextAreaElement | null)?.value ?? '')}
		/>
		{#if fotos().length > 0}
			<ul class="mt-2 flex flex-wrap gap-2" aria-label="Fotos agregadas">
				{#each fotos() as url, i (url)}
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
		<div class="mt-2 flex items-center gap-2">
			{#if fotos().length < MAX_FOTOS}
				<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 border border-ink-300 px-3 text-body font-semibold text-ink-900">
					<Icon name="Image" tamano={20} decorativo />
					{subiendo > 0 ? 'Subiendo…' : fotos().length === 0 ? 'Agregar foto' : 'Otra foto'}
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
			<button
				type="button"
				onclick={() => (masBloques = !masBloques)}
				aria-expanded={masBloques}
				class="inline-flex min-h-[44px] items-center gap-1 px-2 text-body font-semibold text-ink-600"
			>
				<Icon name={masBloques ? 'ChevronUp' : 'ChevronDown'} tamano={16} decorativo />
				Más bloques
			</button>
		</div>
		{#if masBloques}
			<div class="mt-2">
				<DocEditor bind:doc />
			</div>
		{/if}
	</div>

	<!-- 3 · Venta: solo aparece si elegiste Vender -->
	{#if category === 'venta_oferta'}
		<div class="space-y-3 border-t border-ink-200 pt-4">
			<div class="grid grid-cols-2 gap-2">
				<Input
					label="Precio"
					value={extras.precio ?? ''}
					oninput={(e) => {
						extras.precio = (e.currentTarget as HTMLInputElement | null)?.value ?? '';
					}}
					inputmode="decimal"
					placeholder="Ej.: 15000"
				/>
				<Select
					label="Moneda"
					value={extras.moneda ?? ''}
					onchange={(e) => {
						extras.moneda = (e.currentTarget as HTMLSelectElement | null)?.value ?? '';
					}}
					options={CURRENCIES.map((m) => ({ value: m, label: m }))}
					placeholder="Elegí"
				/>
			</div>
			<label class="inline-flex min-h-[44px] cursor-pointer items-center gap-2 text-body text-ink-900">
				<input type="checkbox" bind:checked={flexPrecio} class="h-5 w-5 accent-ink-900" />
				Precio charlable
			</label>
		</div>
	{/if}

	<!-- 4 · Opciones: lo raro, colapsado -->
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
			<div class="mt-2 space-y-3">
				{#if groupFixed}
					<p class="bg-ink-100 px-3 py-2 text-body font-bold text-ink-900">
						Se publica como @{groupFixed}
					</p>
				{:else}
					<Input
						label="Publicar como grupo (opcional)"
						bind:value={groupSlug}
						placeholder="slug-del-grupo (vacío = a mi nombre)"
					/>
				{/if}
				<div class="grid grid-cols-2 gap-2">
					<Select
						label="Quién puede verla"
						bind:value={visibilidad}
						options={visibilityOptions(((groupFixed ?? groupSlug).trim() !== '')).map((o) => ({ value: o.value, label: o.label }))}
					/>
					<Select
						label="Cómo se resuelve"
						bind:value={regla}
						options={RULES.map((r) => ({ value: r.value, label: r.label }))}
					/>
				</div>
			</div>
		{/if}
	</div>

	<!-- 5 · Publicar: un solo botón -->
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
