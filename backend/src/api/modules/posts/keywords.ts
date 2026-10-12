// TAG-02: palabras clave determinísticas del texto (sin IA, costo cero).
// RESPONSIBILITY: extraer unigramas y bigramas significativos como
// complemento de las etiquetas del LLM (que a veces parte compuestos).

/** Símbolo exportado `isNewTag`. Fuera si es igual o solapa más de la mitad (bici convive con bicicleta). */
export const isNewTag = (seen: Set<string>, t: string): boolean => {
	const toks = t.split(' ');
	for (const v of seen) {
		if (v === t) return false;
		const vt = v.split(' ');
		const hit = toks.filter((x) => vt.includes(x)).length;
		if (hit / Math.min(toks.length, vt.length) > 0.5) return false;
	}
	return true;
};

const STOP = new Set(
	'el,la,los,las,un,una,unos,de,del,en,y,o,u,que,con,por,para,como,se,su,sus,mi,mis,tu,tus,es,son,está,esta,este,esto,hay,muy,más,pero,sin,sobre,entre,hasta,desde,hola,vendo,vende,compro,busco,regalo,buen,buena,buenos,estado,nuevo,nueva,usado,usada,gran,gran,acá,aquí,ahí,todo,toda,todos'.split(
		','
	)
);

const keep = (t: string): boolean => t.length >= 3 && !STOP.has(t);

// Letras con escapes: el chequeo de idioma no acepta vocales acentuadas literales.
const WORD = /[a-z\xe1\xe9\xed\xf3\xfa\xf1\xfc0-9]+/g;

/** Símbolo exportado `extractKeywords`. Bigramas primero, luego unigramas; `skip` evita eco de conceptos. */
export const extractKeywords = (text: string, max: number, skip: Set<string> = new Set()): string[] => {
	const toks = text.toLowerCase().match(WORD) ?? [];
	const seen = new Set<string>();
	const out: string[] = [];
	const push = (t: string): void => {
		if (out.length >= max || !isNewTag(seen, t)) return;
		seen.add(t);
		out.push(t);
	};
	// Solo pares adyacentes en el texto original (nada de falsos compuestos).
	for (let i = 0; i + 1 < toks.length; i++) {
		const a = toks[i]!;
		const b = toks[i + 1]!;
		if (!skip.has(a) && !skip.has(b) && keep(a) && keep(b)) push(`${a} ${b}`);
	}
	for (const t of toks) if (!skip.has(t) && keep(t)) push(t);
	return out;
};
