<script lang="ts">
	/**
	 * @component Qr
	 * @description Dibuja un QR como SVG: fondo blanco y un solo path con los
	 * módulos oscuros. Fondo propio porque el tema no es blanco y un lector
	 * necesita contraste; sin imagen ni canvas.
	 * @prop {string} texto - Contenido a codificar.
	 * @prop {number} [tamano=200] - Lado en píxeles.
	 * @prop {string} [etiqueta] - Texto alternativo accesible.
	 */
	import qrcode from 'qrcode-generator';

	type Props = { texto: string; tamano?: number; etiqueta?: string };

	let { texto, tamano = 200, etiqueta = 'Código QR' }: Props = $props();

	// 4 módulos de silencio: es lo que pide el estándar para que el lector enganche.
	const aire = 4;

	// Corrección media: aguanta una foto torcida sin agrandar el código de más.
	const qr = $derived.by(() => {
		const codigo = qrcode(0, 'M');
		codigo.addData(texto);
		codigo.make();
		const n = codigo.getModuleCount();
		let d = '';
		for (let fila = 0; fila < n; fila++) {
			for (let col = 0; col < n; col++) {
				if (codigo.isDark(fila, col)) d += `M${col} ${fila}h1v1h-1z`;
			}
		}
		return { n, d, lado: n + aire * 2 };
	});

	// Cada módulo tiene que medir un número entero de píxeles: si no, los
	// bordes caen en fracciones, la rejilla queda irregular y el lector no
	// engancha el código (el teléfono tenía que girarse para que diera).
	const px = $derived(Math.max(1, Math.floor(tamano / qr.lado)) * qr.lado);
</script>

<svg
	width={px}
	height={px}
	viewBox={`0 0 ${qr.lado} ${qr.lado}`}
	role="img"
	aria-label={etiqueta}
	preserveAspectRatio="xMidYMid meet"
	shape-rendering="crispEdges"
	style="display:block; flex:0 0 auto"
>
	<rect x="0" y="0" width={qr.lado} height={qr.lado} fill="#ffffff" />
	<g transform={`translate(${aire} ${aire})`}>
		<path d={qr.d} fill="#000000" />
	</g>
</svg>
