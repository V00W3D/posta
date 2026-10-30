<!-- TYPE: Functional
ROLE: Diagrama de casos de uso individual con flujo principal y trazabilidad.
RESPONSIBILITY: Dibujar actores, caso central, includes y los pasos reales del CU.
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
	const incluye = $derived(cu.incluye.map((t) => wrap(t, 17)));
	const altoTitulo = $derived(titulo.length * 28);
	const posiciones = $derived.by(() => {
		const n = incluye.length;
		if (n <= 1) return [230];
		if (n === 2) return [145, 315];
		return [115, 230, 345];
	});
	const actores = $derived(cu.actorSecundario ? [150, 330] : [230]);
	const pasos = $derived(cu.flujo.map((texto, i) => ({ n: i + 1, lineas: wrap(texto, 94) })));
	const totalLineas = $derived(pasos.reduce((n, p) => n + p.lineas.length, 0));
	const altoPaso = $derived(totalLineas > 9 ? 18 : 22);
	const fuentePaso = $derived(totalLineas > 9 ? 16 : 18);
</script>

<svg
	viewBox="0 0 1120 780"
	role="img"
	aria-label={`Diagrama de casos de uso ${cu.id}: ${cu.titulo}`}
	class="doc-cu-svg"
>
	<title>{cu.id} · {cu.titulo}</title>
	<rect x="0" y="0" width="1120" height="780" fill="#fbfaff" />

	<!-- Frontera del sistema -->
	<rect x="245" y="45" width="835" height="375" rx="16" fill="none" stroke="#c9bff0" stroke-width="2" stroke-dasharray="8 6" />
	<text x="662" y="76" text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="19" font-weight="700" fill="#3c3188">
		Posta · {cu.modulo}
	</text>

	<!-- Actores -->
	{#each actores as y, i (i)}
		<g transform={`translate(130 ${y})`}>
			<circle cx="0" cy="-52" r="14" fill="none" stroke="#1b1459" stroke-width="3" />
			<line x1="0" y1="-38" x2="0" y2="8" stroke="#1b1459" stroke-width="3" />
			<line x1="-25" y1="-22" x2="25" y2="-22" stroke="#1b1459" stroke-width="3" />
			<line x1="0" y1="8" x2="-21" y2="40" stroke="#1b1459" stroke-width="3" />
			<line x1="0" y1="8" x2="21" y2="40" stroke="#1b1459" stroke-width="3" />
			<text x="0" y="66" text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="18" font-weight="600" fill="#1b1459">
				{i === 0 ? cu.actor : cu.actorSecundario}
			</text>
		</g>
		<line x1="165" y1={y} x2="370" y2="230" stroke="#1b1459" stroke-width="2.5" />
	{/each}

	<!-- Caso de uso central -->
	<ellipse cx="560" cy="230" rx="190" ry={Math.max(80, altoTitulo / 2 + 44)} fill="#e7e1ff" stroke="#4b3be0" stroke-width="3" />
	<text
		x="560"
		y={230 - altoTitulo / 2 + 24}
		text-anchor="middle"
		font-family="Figtree, system-ui, sans-serif"
		fill="#1b1459"
	>
		<tspan x="560" font-size="24" font-weight="800">{cu.id}</tspan>
		{#each titulo as linea, i (i)}
			<tspan x="560" dy={i === 0 ? 34 : 27} font-size="21" font-weight="600">{linea}</tspan>
		{/each}
	</text>

	<!-- Includes -->
	{#each incluye as lineas, i (i)}
		{@const y = posiciones[i] ?? 230}
		<line x1="750" y1="230" x2="818" y2={y} stroke="#4b3be0" stroke-width="2.5" stroke-dasharray="7 5" />
		<text x="784" y={(230 + y) / 2 - 6} text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="15" font-style="italic" fill="#5b50a8" stroke="#fbfaff" stroke-width="4" paint-order="stroke">
			«include»
		</text>
		<ellipse cx="935" cy={y} rx="135" ry="47" fill="#fbfaff" stroke="#4b3be0" stroke-width="2.5" />
		<text x="935" y={y - (lineas.length - 1) * 10 + 6} text-anchor="middle" font-family="Figtree, system-ui, sans-serif" font-size="17" font-weight="600" fill="#1b1459">
			{#each lineas as linea, j (j)}
				<tspan x="935" dy={j === 0 ? 0 : 20}>{linea}</tspan>
			{/each}
		</text>
	{/each}

	<!-- Flujo principal: qué hace el caso de uso, con el API real -->
	<rect x="40" y="440" width="1040" height="300" rx="14" fill="#ffffff" stroke="#d3cbf3" stroke-width="2" />
	<text x="66" y="478" font-family="Figtree, system-ui, sans-serif" font-size="20" font-weight="800" fill="#4b3be0">
		Flujo principal
	</text>
	{#each pasos as paso (paso.n)}
		{@const y = 510 + pasos.slice(0, paso.n - 1).reduce((n, p) => n + p.lineas.length, 0) * altoPaso}
		<text x="66" y={y} font-family="Figtree, system-ui, sans-serif" font-size={fuentePaso} font-weight="700" fill="#4b3be0">
			{paso.n}.
		</text>
		<text x="92" y={y} font-family="Figtree, system-ui, sans-serif" font-size={fuentePaso} fill="#1b1459">
			{#each paso.lineas as linea, j (j)}
				<tspan x="92" dy={j === 0 ? 0 : altoPaso - 3}>{linea}</tspan>
			{/each}
		</text>
	{/each}
	<text x="66" y="724" font-family="Figtree, system-ui, sans-serif" font-size="14" fill="#5b50a8">
		Trazabilidad: {cu.evidencia}
	</text>
</svg>
