#!/usr/bin/env bun
/**
 * @packageDocumentation
 * Separa `tasks.md` en un archivo por card y genera un índice.
 *
 * Cada card está delimitada en `tasks.md` por un par de marcas:
 *
 * ```md
 * <!-- CARD-START id=AUTH-02 -->
 * ---
 * id: AUTH-02
 * ...
 * ---
 * # AUTH-02 — Iniciar sesión (API y cookie)
 * ...
 * <!-- CARD-END id=AUTH-02 -->
 * ```
 *
 * El contenido entre marcas (sin las marcas) se escribe en `<salida>/<id>.md`.
 * Todo lo que quede fuera de las marcas se ignora.
 *
 * @example Uso
 * ```sh
 * bun run scripts/split-tasks.ts                       # tasks.md -> tasks/
 * bun run scripts/split-tasks.ts --check               # solo valida, no escribe
 * bun run scripts/split-tasks.ts --in spec.md --out cards --clean
 * ```
 *
 * Funciona también con Node 22+: `node --experimental-strip-types scripts/split-tasks.ts`.
 */

import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/* ------------------------------------------------------------------ */
/* Tipos                                                               */
/* ------------------------------------------------------------------ */

/** Opciones de línea de comandos. */
export interface Opciones {
  /** Archivo de entrada. */
  entrada: string;
  /** Carpeta de salida. */
  salida: string;
  /** Si es `true` solo valida y no escribe nada. */
  soloValidar: boolean;
  /** Si es `true` borra los `.md` previos de la carpeta de salida. */
  limpiar: boolean;
}

/** Metadatos leídos del encabezado YAML de una card. */
export interface Encabezado {
  id: string;
  titulo: string;
  epica?: string;
  tipo?: string;
  alcance?: string;
  horas?: number;
  dependeDe: string[];
  estado?: string;
}

/** Una card extraída de `tasks.md`. */
export interface Card {
  /** ID declarado en las marcas. */
  id: string;
  /** Línea (1-based) de la marca de inicio, para mensajes de error. */
  linea: number;
  /** Contenido de la card, sin las marcas. */
  contenido: string;
  /** Encabezado YAML ya interpretado. */
  encabezado: Encabezado;
}

/** Resultado de extraer las cards de un texto. */
export interface Extraccion {
  cards: Card[];
  errores: string[];
}

/* ------------------------------------------------------------------ */
/* Constantes                                                          */
/* ------------------------------------------------------------------ */

/** Formato válido de ID de card: `AUTH-02`, `UI-41`, `FUND-01`… */
const ID_CARD = /^[A-Z]+-\d{2,3}$/;
/** IDs de documentos especiales que no son cards de kanban. */
const IDS_ESPECIALES = new Set(['00-PROTOCOLO', '99-PREGUNTAS-ABIERTAS']);
/** Marca de inicio de card. */
const RE_INICIO = /^<!--\s*CARD-START\s+id=([^\s>]+)\s*-->\s*$/;
/** Marca de fin de card. */
const RE_FIN = /^<!--\s*CARD-END\s+id=([^\s>]+)\s*-->\s*$/;

/* ------------------------------------------------------------------ */
/* Argumentos                                                          */
/* ------------------------------------------------------------------ */

/**
 * Interpreta los argumentos de la línea de comandos.
 * @param argv - Argumentos sin `node`/`bun` ni el nombre del script.
 * @returns Las opciones con sus valores por defecto aplicados.
 */
export function leerArgumentos(argv: string[]): Opciones {
  const opciones: Opciones = { entrada: 'tasks.md', salida: 'tasks', soloValidar: false, limpiar: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--in') opciones.entrada = argv[++i] ?? opciones.entrada;
    else if (a === '--out') opciones.salida = argv[++i] ?? opciones.salida;
    else if (a === '--check') opciones.soloValidar = true;
    else if (a === '--clean') opciones.limpiar = true;
    else throw new Error(`Argumento desconocido: ${a}`);
  }
  return opciones;
}

/* ------------------------------------------------------------------ */
/* Encabezado YAML                                                     */
/* ------------------------------------------------------------------ */

/**
 * Interpreta el subconjunto de YAML que usan las cards: pares `clave: valor`,
 * listas en línea `[A, B]` y un nivel de anidado (`fechas:`, `cierre:`).
 * @param contenido - Texto de la card (debe empezar con `---`).
 * @returns El encabezado interpretado.
 * @throws Si la card no tiene encabezado YAML bien formado.
 */
export function leerEncabezado(contenido: string): Encabezado {
  const m = contenido.match(/^---\n([\s\S]*?)\n---\n/);
  if (!m) throw new Error('falta el encabezado YAML');
  const plano: Record<string, string> = {};
  for (const linea of m[1].split('\n')) {
    const kv = linea.match(/^([a-z_]+):\s*(.*)$/);
    if (kv) plano[kv[1]] = kv[2].trim();
  }
  const sinComillas = (v: string) => v.replace(/^"(.*)"$/, '$1');
  const lista = (v: string) =>
    v.startsWith('[') ? v.slice(1, -1).split(',').map((x) => x.trim()).filter(Boolean) : [];
  if (!plano.id) throw new Error('el encabezado no tiene `id`');
  return {
    id: plano.id,
    titulo: sinComillas(plano.titulo ?? ''),
    epica: plano.epica,
    tipo: plano.tipo,
    alcance: plano.alcance,
    horas: plano.horas !== undefined ? Number(plano.horas) : undefined,
    dependeDe: lista(plano.depende_de ?? ''),
    estado: plano.estado,
  };
}

/* ------------------------------------------------------------------ */
/* Extracción                                                          */
/* ------------------------------------------------------------------ */

/**
 * Recorre el texto y extrae cada bloque delimitado por marcas.
 * @param texto - Contenido completo de `tasks.md`.
 * @returns Las cards halladas y los errores de estructura.
 */
export function extraerCards(texto: string): Extraccion {
  const lineas = texto.split('\n');
  const cards: Card[] = [];
  const errores: string[] = [];
  let abierta: { id: string; linea: number; buffer: string[] } | null = null;

  lineas.forEach((linea, i) => {
    const n = i + 1;
    const inicio = linea.match(RE_INICIO);
    const fin = linea.match(RE_FIN);
    if (inicio) {
      if (abierta) errores.push(`línea ${n}: CARD-START ${inicio[1]} dentro de ${abierta.id} (abierta en la línea ${abierta.linea})`);
      abierta = { id: inicio[1], linea: n, buffer: [] };
    } else if (fin) {
      if (!abierta) errores.push(`línea ${n}: CARD-END ${fin[1]} sin CARD-START`);
      else if (abierta.id !== fin[1]) errores.push(`línea ${n}: CARD-END ${fin[1]} no coincide con ${abierta.id}`);
      else {
        const contenido = abierta.buffer.join('\n').trim() + '\n';
        try {
          cards.push({ id: abierta.id, linea: abierta.linea, contenido, encabezado: leerEncabezado(contenido) });
        } catch (e) {
          errores.push(`${abierta.id} (línea ${abierta.linea}): ${(e as Error).message}`);
        }
      }
      abierta = null;
    } else if (abierta) {
      abierta.buffer.push(linea);
    }
  });
  if (abierta) errores.push(`${(abierta as { id: string }).id}: CARD-START sin CARD-END`);
  return { cards, errores };
}

/* ------------------------------------------------------------------ */
/* Validación                                                          */
/* ------------------------------------------------------------------ */

/**
 * Valida la coherencia interna de una card: IDs de HU/CU/CA con el prefijo
 * correcto y referencias cruzadas existentes (CU cita una HU; CA cita un CU).
 * @param card - Card a validar.
 * @returns Lista de problemas (vacía si está bien).
 */
export function validarCard(card: Card): string[] {
  const { id, contenido } = card;
  const problemas: string[] = [];
  if (card.encabezado.id !== id) problemas.push(`${id}: el id del encabezado (${card.encabezado.id}) no coincide con las marcas`);
  if (!IDS_ESPECIALES.has(id) && !ID_CARD.test(id)) problemas.push(`${id}: formato de ID inválido`);
  if (IDS_ESPECIALES.has(id)) return problemas;

  const historias = new Set([...contenido.matchAll(/\*\*(HU-[A-Z]+-\d+-\d+)\*\*/g)].map((m) => m[1]));
  const casos = new Set([...contenido.matchAll(/^### (CU-[A-Z]+-\d+-\d+)/gm)].map((m) => m[1]));
  const criterios = [...contenido.matchAll(/\*\*(CA-[A-Z]+-\d+-\d+)\*\*/g)].map((m) => m[1]);

  if (historias.size === 0) problemas.push(`${id}: no tiene historias de usuario`);
  if (casos.size === 0) problemas.push(`${id}: no tiene casos de uso`);
  if (criterios.length === 0) problemas.push(`${id}: no tiene criterios de aceptación`);

  for (const x of [...historias, ...casos, ...criterios]) {
    if (!x.includes(`-${id}-`)) problemas.push(`${id}: ${x} no pertenece a esta card`);
  }
  for (const m of contenido.matchAll(/^- \*\*Historia:\*\* (HU-[A-Z]+-\d+-\d+)/gm)) {
    if (!historias.has(m[1])) problemas.push(`${id}: un caso de uso cita ${m[1]}, que no existe`);
  }
  for (const m of contenido.matchAll(/\*\*CA-[A-Z]+-\d+-\d+\*\* · .*\(((?:CU-[A-Z]+-\d+-\d+(?:, )?)+)\)\s*$/gm)) {
    for (const cu of m[1].split(', ')) if (!casos.has(cu)) problemas.push(`${id}: un criterio cita ${cu}, que no existe`);
  }
  for (const cu of casos) {
    if (!new RegExp(`\\(.*${cu}.*\\)\\s*$`, 'm').test(contenido)) problemas.push(`${id}: ${cu} no es probado por ningún criterio`);
  }
  return problemas;
}

/**
 * Valida el conjunto: IDs únicos y dependencias existentes.
 * @param cards - Todas las cards extraídas.
 * @returns Lista de problemas (vacía si está bien).
 */
export function validarConjunto(cards: Card[]): string[] {
  const problemas: string[] = [];
  const vistos = new Map<string, number>();
  for (const c of cards) {
    if (vistos.has(c.id)) problemas.push(`${c.id}: ID repetido (líneas ${vistos.get(c.id)} y ${c.linea})`);
    vistos.set(c.id, c.linea);
  }
  for (const c of cards) {
    for (const d of c.encabezado.dependeDe) {
      if (!vistos.has(d)) problemas.push(`${c.id}: depende de ${d}, que no existe`);
      if (d === c.id) problemas.push(`${c.id}: depende de sí misma`);
    }
    problemas.push(...validarCard(c));
  }
  return problemas;
}

/* ------------------------------------------------------------------ */
/* Salida                                                              */
/* ------------------------------------------------------------------ */

/**
 * Escribe un archivo por card en la carpeta de salida.
 * @param cards - Cards a escribir.
 * @param salida - Carpeta de destino (se crea si no existe).
 * @param limpiar - Si es `true`, borra antes los `.md` existentes.
 */
export function escribirCards(cards: Card[], salida: string, limpiar: boolean): void {
  mkdirSync(salida, { recursive: true });
  if (limpiar) for (const f of readdirSync(salida)) if (f.endsWith('.md')) rmSync(join(salida, f));
  for (const c of cards) writeFileSync(join(salida, `${c.id}.md`), c.contenido, 'utf8');
}

/**
 * Construye `_indice.md`: tabla de cards con enlaces tipo wiki (Obsidian) y totales de horas.
 * @param cards - Cards del conjunto.
 * @returns Texto Markdown del índice.
 */
export function construirIndice(cards: Card[]): string {
  const reales = cards.filter((c) => c.encabezado.epica);
  const suma = (alc: string) => reales.filter((c) => c.encabezado.alcance === alc).reduce((t, c) => t + (c.encabezado.horas ?? 0), 0);
  const filas = reales.map((c) => {
    const e = c.encabezado;
    const deps = e.dependeDe.map((d) => `[[${d}]]`).join(', ');
    return `| [[${c.id}]] | ${e.titulo} | ${e.epica} | ${e.tipo ?? ''} | ${e.alcance ?? ''} | ${e.horas ?? ''} | ${e.estado ?? ''} | ${deps} |`;
  });
  return [
    '# Índice de cards', '',
    `Cards: ${reales.length} · Horas TFI: ${suma('TFI')} · Horas Ext: ${suma('Ext')}`, '',
    '| ID | Título | Épica | Tipo | Alcance | Horas | Estado | Depende de |',
    '|---|---|---|---|---|---|---|---|', ...filas, '',
  ].join('\n');
}

/* ------------------------------------------------------------------ */
/* Programa principal                                                  */
/* ------------------------------------------------------------------ */

/**
 * Punto de entrada del script.
 * @param argv - Argumentos de la línea de comandos.
 * @returns Código de salida del proceso (0 = bien, 1 = errores de validación).
 */
export function main(argv: string[]): number {
  const opciones = leerArgumentos(argv);
  const ruta = resolve(opciones.entrada);
  if (!existsSync(ruta)) {
    console.error(`No existe ${ruta}`);
    return 1;
  }
  const { cards, errores } = extraerCards(readFileSync(ruta, 'utf8'));
  const problemas = [...errores, ...validarConjunto(cards)];
  if (problemas.length > 0) {
    console.error(`Se encontraron ${problemas.length} problema(s):`);
    for (const p of problemas) console.error(`  - ${p}`);
    return 1;
  }
  if (opciones.soloValidar) {
    console.log(`OK: ${cards.length} cards válidas (no se escribió nada).`);
    return 0;
  }
  escribirCards(cards, resolve(opciones.salida), opciones.limpiar);
  writeFileSync(join(resolve(opciones.salida), '_indice.md'), construirIndice(cards), 'utf8');
  console.log(`OK: ${cards.length} cards escritas en ${opciones.salida}/ (más _indice.md).`);
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}` || process.argv[1]?.endsWith('split-tasks.ts')) {
  process.exitCode = main(process.argv.slice(2));
}
