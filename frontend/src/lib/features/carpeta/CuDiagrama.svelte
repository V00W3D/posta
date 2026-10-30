<!-- TYPE: Functional
ROLE: Diagrama de casos de uso individual (uno por CU, capítulo 4).
RESPONSIBILITY: Dibujar actores, caso central e includes con texto legible en A4 apaisada.
MAIN OPERATION: Componer SVG determinista desde el detalle real del caso de uso.
-->
<script lang="ts">
	import type { CuDetalle } from '$lib/features/carpeta/contenido/casos-uso-detalle';
	type Props = { cu: CuDetalle };
	let { cu }: Props = $props();

	const wrap = (texto: string, max: number): string[] => {
		const palabras = texto.split(/\s+/);
		const lineas: string[] = [];
		let actual = '';
		for (const palabra of palabras) {
			const prueba = actual ? `${actual} ${palabra}` : palabra;
			if (prueba.length > max && actual) {
				lineas.push(actual);
				actual = palabra;
			} else actual = prueba;
		}
		if (actual) lineas.push(actual);
		return lineas;
	};

	const titulo = $derived(wrap(cu.titulo, 24));
	const incluye = $derived(cu.incluye.map((t) => wrap(t, 18)));
	const altoTitulo = $derived(titulo.length * 34);
	const posiciones = $derived.by(() => {
		const n = incluye.length;
		if (n <= 1) return [310];
		if (n === 2) return [190, 420];
		return [140, 310, 480];
	});
	const actores = $derived(cu.actorSecundario ? [200, 430] : [310]);
</script>

<svg
	viewBox="0 0 1120 620"
	role="img"
	aria-label={`Diagrama de casos de uso ${cu.id}: ${cu.titulo}`}
	class="doc-cu-svg"
>
	<title>{cu.id} · {cu.titulo}</title>
	<rect x="0" y="0" width="1120" height="620" fill="#fbfaff" />

	<!-- Frontera del sistema -->
	<rect x="250" y="55" width="830" height="510" rx="18" fill="none" stroke="#c9bff0" stroke-width="2" stroke-dasharray="8 6" />
	<text x="665" y="88" text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="20" font-weight="700" fill="#3c3188">
		Posta · {cu.modulo}
	</text>

	<!-- Actores -->
	{#each actores as y, i (i)}
		<g transform={`translate(135 ${y})`}>
			<circle cx="0" cy="-62" r="16" fill="none" stroke="#1b1459" stroke-width="3" />
			<line x1="0" y1="-46" x2="0" y2="8" stroke="#1b1459" stroke-width="3" />
			<line x1="-28" y1="-28" x2="28" y2="-28" stroke="#1b1459" stroke-width="3" />
			<line x1="0" y1="8" x2="-24" y2="46" stroke="#1b1459" stroke-width="3" />
			<line x1="0" y1="8" x2="24" y2="46" stroke="#1b1459" stroke-width="3" />
			<text x="0" y="76" text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="19" font-weight="600" fill="#1b1459">
				{i === 0 ? cu.actor : cu.actorSecundario}
			</text>
		</g>
		<line
			x1="175"
			y1={y}
			x2="365"
			y2="310"
			stroke="#1b1459"
			stroke-width="2.5"
		/>
	{/each}

	<!-- Caso de uso central -->
	<ellipse cx="560" cy="310" rx="195" ry={Math.max(92, altoTitulo / 2 + 50)} fill="#e7e1ff" stroke="#4b3be0" stroke-width="3" />
	<text
		x="560"
		y={310 - altoTitulo / 2 + 30}
		text-anchor="middle"
		font-family="Figtree, system-ui, sans-serif"
		fill="#1b1459"
	>
		<tspan x="560" font-size="25" font-weight="800">{cu.id}</tspan>
		{#each titulo as linea, i (i)}
			<tspan x="560" dy={i === 0 ? 38 : 32} font-size="23" font-weight="600">{linea}</tspan>
		{/each}
	</text>

	<!-- Includes -->
	{#each incluye as lineas, i (i)}
		{@const y = posiciones[i] ?? 310}
		<line x1="750" y1="310" x2="815" y2={y} stroke="#4b3be0" stroke-width="2.5" stroke-dasharray="7 5" />
		<text x="782" y={(310 + y) / 2 - 8} text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="16" font-style="italic" fill="#5b50a8" stroke="#fbfaff" stroke-width="4" paint-order="stroke">
			«include»
		</text>
		<ellipse cx="925" cy={y} rx="140" ry="56" fill="#fbfaff" stroke="#4b3be0" stroke-width="2.5" />
		<text x="925" y={y - (lineas.length - 1) * 11 + 7} text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="18" font-weight="600" fill="#1b1459">
			{#each lineas as linea, j (j)}
				<tspan x="925" dy={j === 0 ? 0 : 22}>{linea}</tspan>
			{/each}
		</text>
	{/each}
</svg>
