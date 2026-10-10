// TYPE: Script
// ROLE: Pre-etiqueta los 300 avisos semilla con normalizador + 3B.
// RESPONSIBILITY: Por cada aviso: normaliza, puntúa eufemismos, consulta al
//   modelo con few-shot y gramática estricta. El humano corrige `final`.
//   Uso: bun ia/preetiquetar.ts
// DEFINES: nada (solo uso CLI).
import { normalize, score } from '../backend/src/moderation/normalize.ts';

const BASE = '<|begin_of_text|><|start_header_id|>system<|end_header_id|>\nClasificas avisos en una categoria: compra, venta, servicio, comunidad, adulto. Responde SOLO la categoria.<|eot_id|><|start_header_id|>user<|end_header_id|>\nCompro auto usado, pago contado<|eot_id|><|start_header_id|>assistant<|end_header_id|>\ncompra<|eot_id|><|start_header_id|>user<|end_header_id|>\nVendo bicicleta rodado 29, zona centro<|eot_id|><|start_header_id|>assistant<|end_header_id|>\nventa<|eot_id|><|start_header_id|>user<|end_header_id|>\nHago plomeria a domicilio, presupuestos gratis<|eot_id|><|start_header_id|>assistant<|end_header_id|>\nservicio<|eot_id|><|start_header_id|>user<|end_header_id|>\n__Q__<|eot_id|><|start_header_id|>assistant<|end_header_id|>\n';

const GRAMMAR = 'root ::= ("compra"|"venta"|"servicio"|"comunidad"|"adulto")';

const clasificar = async (norma: string): Promise<string> => {
	const r = await fetch('http://127.0.0.1:8088/completion', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify({
			prompt: BASE.replace('__Q__', norma),
			temperature: 0,
			n_predict: 5,
			cache_prompt: true,
			grammar: GRAMMAR
		})
	});
	const d = (await r.json()) as { content: string };
	return d.content.trim();
};

const texto = await Bun.file(new URL('./datos/candidatos.jsonl', import.meta.url)).text();
const lineas = texto.split('\n').filter(Boolean);
const salida: string[] = [];
let i = 0;
for (const l of lineas) {
	const { texto: aviso, esperada } = JSON.parse(l) as { texto: string; esperada: string };
	const clean = normalize(aviso);
	const { points, terms } = score(clean);
	const modelo = await clasificar(clean);
	salida.push(JSON.stringify({ texto: aviso, norma: clean, esperada, sospecha: points, terminos: terms, modelo, final: null }));
	i++;
	if (i % 25 === 0) console.log(`[${i}/${lineas.length}]`);
}
await Bun.write(new URL('./datos/preetiquetado.jsonl', import.meta.url), salida.join('\n') + '\n');
console.log(`OK ${salida.length} avisos → ia/datos/preetiquetado.jsonl`);
