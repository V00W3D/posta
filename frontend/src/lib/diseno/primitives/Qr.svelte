<script lang="ts">
	/**
	 * @component Qr
	 * @description Dibuja un QR como SVG (sin imagen ni canvas): un solo path con
	 *              todos los módulos oscuros. Fondo blanco fijo, porque un lector
	 *              necesita contraste y no el tema de la app.
	 * @prop {string} texto - Contenido a codificar.
	 * @prop {number} [tamano=200] - Lado en píxeles.
	 * @prop {string} [etiqueta] - Texto alternativo accesible.
	 */
	import qrcode from 'qrcode-generator';

	type Props = { texto: string; tamano?: number; etiqueta?: string };

	let { texto, tamano = 200, etiqueta = 'Código QR' }: Props = $props();

	// Corrección media: aguanta una foto torcida y no agranda el código de más.
	const construido = $derived.by(() => {
		const qr = qrcode(0, 'M');
		qr.addData(texto);
		qr.make();
		const n = qr.getModuleCount();
		let d = '';
		for (let fila = 0; fila < n; fila++) {
			for (let col = 0; col < n; col++) {
				if (qr.isDark(fila, col)) d += `M${col} ${fila}h1v1h-1z`;
			}
		}
		return { n, d };
	});
</script>

<svg
	width={tamano}
	height={tamano}
	viewBox={`-1 -1 ${construido.n + 2} ${construido.n + 2}`}
	role="img"
	aria-label={etiqueta}
	class="round-md bg-white"
	shape-rendering="crispEdges"
>
	<path d={construido.d} fill="#000000" />
</svg>
