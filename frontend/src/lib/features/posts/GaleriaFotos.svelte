<!--
TYPE: Functional
ROLE: Galería de fotos de la posta (1 a 4 visibles + resto tras "+N").
RESPONSIBILITY: Dibujar la grilla (100/50/33/2x2), el overlay +N y avisar qué índice se abrió.
MAIN OPERATION: GaleriaFotos (grilla táctil; el carrusel vive en CarruselFotos).
-->
<script lang="ts">
	/**
	 * @component GaleriaFotos
	 * @description Grilla de fotos: 1 a ancho completo, 2 en mitades,
	 *              3 en tercios, 4+ en 2x2 con overlay "+N" en la cuarta
	 *              (N = restantes desde la cuarta). Nunca miniaturas de
	 *              menos del 25%. Click avisa el índice para el carrusel.
	 *
	 * @prop {string[]} fotos - URLs en orden (ya absolutas o relativas).
	 * @prop {string} titulo - Alt de cada foto.
	 * @prop {(i: number) => void} [onAbrir] - Índice tocado.
	 */
	import { safeUrl } from '$lib/utils/format';

	type Props = {
		fotos: string[];
		titulo: string;
		onAbrir?: (indice: number) => void;
	};

	let { fotos, titulo, onAbrir }: Props = $props();

	// Propósito: absolutiza una vez (relativas cuelgan de la API).
	let urls = $derived(fotos.map((u) => safeUrl(u)).filter((u): u is string => u !== null));
	// Propósito: si una foto cae (404/error) se oculta su celda en vez de
	// mostrar el icono roto dentro de la grilla.
	let caidas = $state<boolean[]>([]);
	// Propósito: miniatura de la API solo para medios propios.
	const miniDe = (u: string): string | null =>
		u.includes('/medios/') ? `${u}?t=mini` : null;
	let cargadas = $state<boolean[]>([]);
	$effect(() => {
		void fotos;
		cargadas = urls.map(() => false);
		caidas = urls.map(() => false);
	});
	// Propósito: 4 visibles como máximo; el resto vive tras el "+N".
	let visibles = $derived(urls.slice(0, 4));
	let resto = $derived(urls.length - 3);
</script>

{#if urls.length > 0}
	<div class="galeria" data-n={Math.min(urls.length, 4)} role="group" aria-label={`Fotos de «${titulo}»`}>
		{#each visibles as url, i (url)}
			{#if !caidas[i]}
				<button
					type="button"
					class="foto-celda"
					aria-label={`Abrir foto ${i + 1} de ${urls.length}`}
					onclick={() => onAbrir?.(i)}
				>
					<img
						src={url}
						srcset={miniDe(url) ? `${miniDe(url)} 400w, ${url} 1200w` : undefined}
						sizes="(max-width: 700px) 100vw, 700px"
						alt=""
						loading="lazy"
						class:foto-cargando={!cargadas[i]}
						onload={() => {
							cargadas[i] = true;
						}}
						onerror={() => {
							caidas[i] = true;
						}}
					/>
					{#if i === 3 && resto > 1}
						<span class="foto-mas" aria-hidden="true">+{resto}</span>
					{/if}
				</button>
			{/if}
		{/each}
	</div>
{/if}

<style>
	.galeria {
		display: grid;
		gap: 2px;
		width: calc(100% + 2rem);
		margin: 0 -1rem;
		flex: 1 1 100%;
	}
	.galeria[data-n='1'] {
		grid-template-columns: 1fr;
	}
	.galeria[data-n='2'] {
		grid-template-columns: 1fr 1fr;
	}
	.galeria[data-n='3'] {
		grid-template-columns: 1fr 1fr 1fr;
	}
	.galeria[data-n='4'] {
		grid-template-columns: 1fr 1fr;
	}
	.foto-celda {
		position: relative;
		display: block;
		width: 100%;
		padding: 0;
		border: 0;
		background: var(--color-ink-100);
		cursor: zoom-in;
	}
	.galeria[data-n='1'] .foto-celda {
		aspect-ratio: 16 / 9;
	}
	.galeria[data-n='2'] .foto-celda,
	.galeria[data-n='3'] .foto-celda {
		aspect-ratio: 1 / 1;
	}
	.galeria[data-n='4'] .foto-celda {
		aspect-ratio: 4 / 3;
	}
	.foto-celda img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}
	.foto-celda img.foto-cargando {
		background: linear-gradient(90deg, var(--color-ink-200) 25%, var(--color-ink-100) 50%, var(--color-ink-200) 75%);
		background-size: 200% 100%;
		animation: skel-pulso 1.2s ease-in-out infinite;
	}
	@media (prefers-reduced-motion: reduce) {
		.foto-celda img.foto-cargando {
			animation: none;
		}
	}
	.foto-mas {
		position: absolute;
		inset: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		background: rgb(3 8 16 / 0.55);
		color: #fff;
		font-family: var(--font-display);
		font-size: var(--text-display-lg);
		font-weight: 800;
	}
</style>
