<!--
TYPE: Functional
ROLE: Menú compacto de adjuntos del composer (un solo botón, menos fricción).
RESPONSIBILITY: Elegir qué adjuntar (imagen, video, cámara, grabar, audio,
archivo); Grabar abre su segundo step (voz o video).
MAIN OPERATION: lista de opciones de 44px; avisa la elección y se cierra.
-->
<script lang="ts">
	/**
	 * @component ModalAdjuntar
	 * @description Segundo menú del composer: qué adjuntar.
	 *
	 * @prop {boolean} open - Apertura (bindeable).
	 * @prop {(kind: AdjuntoKind) => void} onElegir - Elección (el composer ejecuta).
	 * @prop {() => void} onclose - Cierre sin elegir.
	 */
	import Modal from '$lib/design-system/primitives/Modal.svelte';
	import Icon, { type IconName } from '$lib/design-system/primitives/Icon.svelte';

	/** Opción del primer step (filesystem, cámara o grabación). */
	export type AdjuntoKind = 'image' | 'video' | 'camera' | 'voice' | 'videorec' | 'audio' | 'file';

	/** Opción de inserción (bloques y formatos de lista). */
	export type InsertoKind = 'h1' | 'h2' | 'tabla' | 'encuesta' | 'item' | 'cita' | 'ul' | 'ol' | 'lugar';

	type Props = {
		open: boolean;
		/** 'adjuntar' trae Grabar con segundo step; 'insertar' es lista plana. */
		mode?: 'adjuntar' | 'insertar';
		onElegir: (kind: AdjuntoKind | InsertoKind) => void;
		onclose: () => void;
	};

	let { open = $bindable(false), mode = 'adjuntar', onElegir, onclose }: Props = $props();

	// Propósito: Grabar tiene segundo step (voz o video); el resto actúa directo.
	let step: 'lista' | 'grabar' = $state('lista');

	type Opcion = {
		kind: AdjuntoKind | InsertoKind | 'grabar';
		label: string;
		icon: IconName;
	};

	const LISTA: Opcion[] = [
		{ kind: 'image', label: 'Imagen', icon: 'Image' },
		{ kind: 'video', label: 'Video', icon: 'Play' },
		{ kind: 'camera', label: 'Cámara', icon: 'Camera' },
		{ kind: 'grabar', label: 'Grabar', icon: 'Mic' },
		{ kind: 'audio', label: 'Audio', icon: 'AudioLines' },
		{ kind: 'file', label: 'Archivo', icon: 'Paperclip' }
	];

	const GRABAR: Opcion[] = [
		{ kind: 'voice', label: 'Nota de voz', icon: 'Mic' },
		{ kind: 'videorec', label: 'Video', icon: 'Video' }
	];

	const INSERTAR: Opcion[] = [
		{ kind: 'h1', label: 'Título', icon: 'Heading1' },
		{ kind: 'h2', label: 'Subtítulo', icon: 'Heading2' },
		{ kind: 'tabla', label: 'Tabla', icon: 'Table' },
		{ kind: 'encuesta', label: 'Encuesta', icon: 'ChartColumn' },
		{ kind: 'item', label: 'Ítem', icon: 'Tag' },
		{ kind: 'cita', label: 'Cita', icon: 'Quote' },
		{ kind: 'lugar', label: 'Ubicación', icon: 'MapPin' },
		{ kind: 'ul', label: 'Lista con viñetas', icon: 'List' },
		{ kind: 'ol', label: 'Lista numerada', icon: 'ListOrdered' }
	];

	// Propósito: elegir avisa y cierra; Grabar pasa al segundo step.
	const tocar = (op: Opcion): void => {
		if (op.kind === 'grabar') {
			step = 'grabar';
			return;
		}
		const kind: AdjuntoKind | InsertoKind = op.kind;
		step = 'lista';
		open = false;
		onElegir(kind);
	}

	// Propósito: al close se vuelve al primer step para la próxima.
	const close = (): void => {
		step = 'lista';
		onclose();
	}
</script>

<Modal bind:open title={step === 'grabar' ? 'Grabar' : mode === 'insertar' ? 'Insertar' : 'Adjuntar'} onclose={close}>
	<div class="flex flex-col gap-1">
		{#if step === 'grabar'}
			<button
				type="button"
				class="flex min-h-[44px] cursor-pointer items-center gap-3 px-2 text-left text-body text-ink-600 hover:text-ink-900"
				onclick={() => (step = 'lista')}
				aria-label="Volver a adjuntar"
			>
				<Icon name="ChevronLeft" decorativo />
				<span>Atrás</span>
			</button>
		{/if}
		{#each (step === 'grabar' ? GRABAR : mode === 'insertar' ? INSERTAR : LISTA) as op (op.kind)}
			<button
				type="button"
				class="round-md flex min-h-[44px] cursor-pointer items-center gap-3 px-3 text-left text-body text-ink-900 transition-colors hover:bg-ink-200"
				onclick={() => tocar(op)}
			>
				<Icon name={op.icon} tamano={20} decorativo />
				<span class="flex-1 font-semibold">{op.label}</span>
				{#if op.kind === 'grabar'}<Icon name="ChevronRight" decorativo />{/if}
			</button>
		{/each}
	</div>
</Modal>
